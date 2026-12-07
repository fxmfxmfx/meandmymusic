import io
import os
import zipfile
from pathlib import Path
from urllib.parse import unquote

import anyio
import pytest

from app.library_download import CHUNK_SIZE, FolderZipResponse, stream_folder_zip


def test_folder_download_preserves_structure_bytes_and_unicode(auth, settings):
    name = "Альбом & #1"
    folder = settings.library / "Artist" / name
    (folder / "CD2" / "Empty").mkdir(parents=True)
    contents = {
        "01.flac": b"fLaC\x00\xff" * 100000,
        "CD2/02 — песня.mp3": b"MP3",
        "cover.jpg": b"cover",
        "booklet.pdf": b"booklet",
    }
    for relative, data in contents.items():
        (folder / relative).write_bytes(data)
    (folder / ".staging").mkdir()
    (folder / ".staging/secret.txt").write_bytes(b"hidden")
    (folder / ".hidden").write_bytes(b"hidden")
    (settings.inbox / "private.flac").write_bytes(b"private")
    (folder / "link.flac").symlink_to(settings.inbox / "private.flac")
    (folder / "outside").symlink_to(settings.inbox, target_is_directory=True)
    (folder / "bad\\..\\name").write_bytes(b"unsafe ZIP name")
    os.mkfifo(folder / "pipe")
    response = auth.get("/api/library/download", params={"path": f"Artist/{name}"})
    assert response.status_code == 200
    assert response.headers["content-type"] == "application/zip"
    assert response.headers["cache-control"] == "no-store"
    assert response.headers["content-disposition"].startswith("attachment; filename*=")
    assert unquote(response.headers["content-disposition"].split("''", 1)[1]) == name + ".zip"
    with zipfile.ZipFile(io.BytesIO(response.content)) as archive:
        assert archive.testzip() is None
        assert set(archive.namelist()) == {
            f"{name}/", f"{name}/CD2/", f"{name}/CD2/Empty/",
            *(f"{name}/{relative}" for relative in contents),
        }
        for relative, data in contents.items():
            assert archive.read(f"{name}/{relative}") == data
            assert archive.getinfo(f"{name}/{relative}").compress_type == zipfile.ZIP_STORED
            assert (folder / relative).read_bytes() == data
    assert (folder / "link.flac").is_symlink()
    assert (folder / "outside").is_symlink()


def test_empty_folder_and_folder_access_validation(client, settings):
    (settings.library / "empty").mkdir()
    (settings.library / ".hidden").mkdir()
    (settings.inbox / "album").mkdir()
    (settings.library / "link").symlink_to(settings.inbox / "album", target_is_directory=True)
    assert client.get("/api/library/download", params={"path": "empty"}).status_code == 401
    client.headers["X-Requested-With"] = "meandmymusic"
    assert client.post("/api/login", json={"password": settings.password}).status_code == 200
    response = client.get("/api/library/download", params={"path": "empty"})
    assert response.status_code == 200
    with zipfile.ZipFile(io.BytesIO(response.content)) as archive:
        assert archive.namelist() == ["empty/"]
    for path in (".", ".hidden", "../inbox/album", str(settings.inbox / "album"), "link"):
        assert client.get("/api/library/download", params={"path": path}).status_code == 400
    assert client.get("/api/library/download", params={"path": "album", "root": "inbox"}).status_code == 404


def test_zip_stream_reads_large_files_in_chunks_and_closes_on_cancel(settings):
    folder = settings.library / "album"
    folder.mkdir()
    track = folder / "large.flac"
    track.write_bytes(b"x" * (CHUNK_SIZE * 6))
    stream = stream_folder_zip(settings.library, Path("album"))
    assert next(stream).startswith(b"PK")
    assert len(next(stream)) <= CHUNK_SIZE + 1024
    assert len(next(stream)) <= CHUNK_SIZE + 1024
    stream.close()
    chunks = list(stream_folder_zip(settings.library, Path("album")))
    assert len(chunks) >= 8
    assert max(map(len, chunks)) <= CHUNK_SIZE + 1024
    with zipfile.ZipFile(io.BytesIO(b"".join(chunks))) as archive:
        assert archive.read("album/large.flac") == track.read_bytes()


@pytest.mark.asyncio
async def test_disconnect_closes_archive_generator(settings):
    folder = settings.library / "album"
    folder.mkdir()
    (folder / "large.flac").write_bytes(b"x" * (CHUNK_SIZE * 3))
    response = FolderZipResponse(settings.library, Path("album"))
    disconnect = anyio.Event()
    bodies = 0

    async def send(message):
        nonlocal bodies
        if message["type"] == "http.response.body":
            bodies += 1
            if bodies == 2:
                disconnect.set()
                await anyio.sleep_forever()

    async def receive():
        await disconnect.wait()
        return {"type": "http.disconnect"}

    with anyio.fail_after(5):
        await response({"type": "http", "asgi": {"spec_version": "2.3"}}, receive, send)
    assert bodies == 2
    assert response.archive_stream.gi_frame is None
