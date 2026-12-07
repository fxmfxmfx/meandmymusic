"""Stream folders as ZIP archives without temporary files or transcoding."""
import os
import stat
import zipfile
from pathlib import Path, PureWindowsPath
from urllib.parse import quote

import anyio
from fastapi.responses import StreamingResponse


CHUNK_SIZE = 256 * 1024
DIRECTORY_FLAGS = os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW


class ZipBuffer:
    """Unseekable ZIP output; drain after each member or chunk."""

    def __init__(self):
        self.pending = bytearray()

    def write(self, data):
        self.pending.extend(data)
        return len(data)

    def flush(self):
        pass

    def drain(self):
        data = bytes(self.pending)
        self.pending.clear()
        return data


def visible(name):
    # Match the Library browser's hidden-file policy and exclude names that
    # could be interpreted as path separators by Windows ZIP extractors.
    return not name.startswith(".") and "\\" not in name and not PureWindowsPath(name).drive


class FolderZipResponse(StreamingResponse):
    def __init__(self, root, relative):
        self.archive_stream = stream_folder_zip(root, relative)
        filename = quote(relative.name + ".zip", safe="")
        super().__init__(self.archive_stream, media_type="application/zip",
                         headers={"Content-Disposition": f"attachment; filename*=UTF-8''{filename}",
                                  "X-Accel-Buffering": "no"})

    async def __call__(self, scope, receive, send):
        try:
            await super().__call__(scope, receive, send)
        finally:
            # A browser can cancel mid-file. Release directory and track
            # descriptors even when the response iterator was not exhausted.
            with anyio.CancelScope(shield=True):
                await anyio.to_thread.run_sync(self.archive_stream.close)


def stream_folder_zip(root: Path, relative: Path):
    """Walk through directory descriptors, never following symbolic links."""
    fd = os.open(root, DIRECTORY_FLAGS)
    try:
        for part in relative.parts:
            child = os.open(part, DIRECTORY_FLAGS, dir_fd=fd)
            os.close(fd)
            fd = child

        buffer = ZipBuffer()
        # Audio is already compressed in most formats. Store bytes directly
        # and permit ZIP64 for large folders and individual tracks.
        with zipfile.ZipFile(buffer, "w", compression=zipfile.ZIP_STORED,
                             allowZip64=True) as archive:
            def walk_error(error):
                raise error

            for path, folders, files, parent_fd in os.fwalk(
                    ".", dir_fd=fd, follow_symlinks=False, onerror=walk_error):
                folders[:] = sorted(name for name in folders if visible(name)
                                    and stat.S_ISDIR(os.stat(
                                        name, dir_fd=parent_fd, follow_symlinks=False).st_mode))
                prefix = (Path(relative.name) / path).as_posix()
                archive.mkdir(prefix + "/")
                yield buffer.drain()
                for name in sorted(files):
                    if not visible(name):
                        continue
                    info = os.stat(name, dir_fd=parent_fd, follow_symlinks=False)
                    if not stat.S_ISREG(info.st_mode):
                        continue
                    # Check again after opening to prevent symlink/FIFO swaps
                    # between directory enumeration and reading.
                    file_fd = os.open(name, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK,
                                      dir_fd=parent_fd)
                    try:
                        if not stat.S_ISREG(os.fstat(file_fd).st_mode):
                            raise OSError("Library file changed during download")
                        with os.fdopen(file_fd, "rb", closefd=False) as source:
                            with archive.open(prefix + "/" + name, "w", force_zip64=True) as member:
                                while chunk := source.read(CHUNK_SIZE):
                                    member.write(chunk)
                                    yield buffer.drain()
                            yield buffer.drain()
                    finally:
                        os.close(file_fd)
        yield buffer.drain()
    finally:
        os.close(fd)
