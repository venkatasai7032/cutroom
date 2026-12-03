/** Node loader: resolves extensionless specifiers to .ts files. */
export function resolve(specifier, context, defaultResolve) {
  if (
    (specifier.startsWith("./") || specifier.startsWith("../")) &&
    !specifier.endsWith(".ts") &&
    !specifier.endsWith(".tsx") &&
    !specifier.endsWith(".js") &&
    !specifier.endsWith(".json")
  ) {
    const resolved = defaultResolve(specifier + ".ts", context);
    if (resolved) return resolved;
  }
  return defaultResolve(specifier, context);
}
