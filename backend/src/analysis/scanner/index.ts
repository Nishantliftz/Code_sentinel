import { Source } from "../../validators";
import { ApiError } from "../../utils/errors";
export const extensions = [
  ".ts",
  ".tsx",
  ".js",
  ".jsx",
  ".mts",
  ".cts",
  ".mjs",
  ".cjs",
];
export function scanner() {
  const files: Source[] = [];
  const seen = new Set<string>();
  let bytes = 0;
  function accepts(path: string) {
    const parts = path.split("/");
    return (
      !parts.some(
        (p) =>
          !p ||
          p.startsWith(".") ||
          /^(node_modules|vendor|build|dist|out|coverage|target|__generated__)$/i.test(
            p,
          ),
      ) &&
      !/[\\:\x00-\x1f]/.test(path) &&
      extensions.some((ext) => path.endsWith(ext)) &&
      !/\.(min|d)\.[^.]+$/.test(path)
    );
  }
  function add(file: Source) {
    if (!accepts(file.path)) return;
    const size = Buffer.byteLength(file.content);
    bytes += size;
    if (seen.has(file.path))
      throw new ApiError(422, "DUPLICATE_PATH", "Duplicate file path");
    if (
      size > 524288 ||
      bytes > 5 * 1024 * 1024 ||
      files.length >= 1500 ||
      file.path.length > 400
    )
      throw new ApiError(413, "SOURCE_LIMIT", "Source exceeds scan limits");
    seen.add(file.path);
    files.push(file);
  }
  function result() {
    if (!files.length)
      throw new ApiError(422, "NO_SOURCE", "No supported source files found");
    return files.sort((a, b) => a.path.localeCompare(b.path));
  }
  return { add, accepts, result };
}
