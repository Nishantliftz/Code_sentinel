import axios from "axios";
import { extract } from "tar-stream";
import { createGunzip } from "node:zlib";
import { pipeline } from "node:stream/promises";
import { Transform } from "node:stream";
import { Source } from "../validators";
import { scanner } from "../analysis/scanner";
import { ApiError } from "../utils/errors";
export async function sources(url: string, files?: Source[]) {
  const scan = scanner();
  if (files) {
    files.forEach(scan.add);
    return scan.result();
  }
  if (!url)
    throw new ApiError(
      422,
      "SOURCE_REQUIRED",
      "Supply files or a public GitHub URL",
    );
  const repo = new URL(url);
  if (
    repo.host !== "github.com" ||
    !/^\/[\w-]+\/[\w.-]+\/?$/.test(repo.pathname)
  )
    throw new ApiError(
      422,
      "UNSUPPORTED_REPOSITORY",
      "Automatic scans require a public GitHub repository. Supply a source snapshot for other hosts.",
    );
  const slug = repo.pathname.replace(/\/$/, "").replace(/\.git$/, "");
  const archive = extract();
  archive.on("entry", (header, stream, next) => {
    const path = header.name.split("/").slice(1).join("/");
    stream.on("error", (e) => archive.destroy(e));
    if (header.type !== "file" || !scan.accepts(path)) {
      stream.on("end", next);
      stream.resume();
      return;
    }
    if ((header.size ?? 0) > 524288) {
      archive.destroy(
        new ApiError(413, "SOURCE_LIMIT", "Source exceeds scan limits"),
      );
      return;
    }
    const chunks: Buffer[] = [];
    stream.on("data", (chunk) => chunks.push(chunk as Buffer));
    stream.on("end", () => {
      try {
        scan.add({ path, content: Buffer.concat(chunks).toString() });
        next();
      } catch (error) {
        archive.destroy(error as Error);
      }
    });
  });
  function limit(max: number) {
    return new Transform({
      transform(chunk, _, done) {
        max -= chunk.length;
        if (max < 0)
          return done(
            new ApiError(413, "ARCHIVE_LIMIT", "Repository archive too large"),
          );
        done(null, chunk);
      },
    });
  }
  try {
    const response = await axios.get(
      "https://codeload.github.com" + slug + "/tar.gz/HEAD",
      {
        responseType: "stream",
        maxRedirects: 0,
        timeout: 20000,
        signal: AbortSignal.timeout(30000),
        decompress: false,
      },
    );
    await pipeline(
      response.data,
      limit(25 * 1024 * 1024),
      createGunzip(),
      limit(80 * 1024 * 1024),
      archive,
    );
  } catch (e) {
    if (e instanceof ApiError) throw e;
    throw new ApiError(
      502,
      "REPOSITORY_UNAVAILABLE",
      "Could not read public GitHub archive",
    );
  }
  return scan.result();
}
