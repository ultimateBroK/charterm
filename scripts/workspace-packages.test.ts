import { expect, test } from "bun:test";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import ts from "typescript";
import { dirname, resolve, sep } from "node:path";

const root = resolve(import.meta.dir, "..");

test("Docker installs the current workspace manifests before the frozen install", () => {
  const docker = readFileSync(resolve(root, "Dockerfile"), "utf8");
  expect(docker).toContain("RUN bun install --frozen-lockfile");
  const beforeInstall = docker.split("RUN bun install --frozen-lockfile")[0];
  const manifests = readdirSync(resolve(root, "packages"))
    .map((dir) => `packages/${dir}/package.json`)
    .filter((file) => existsSync(resolve(root, file)));
  const copied = Array.from(beforeInstall.matchAll(/^COPY (packages\/\S+\/package.json) \.\/(packages\/\S+)\/$/gm));
  expect(copied.map(([, file]) => file).sort()).toEqual(manifests.sort());
  for (const [, source, dest] of copied) expect(source).toBe(`${dest}/package.json`);
});

const manifests = readdirSync(resolve(root, "packages"))
  .map(dir => resolve(root, "packages", dir))
  .filter(folder => existsSync(resolve(folder, "package.json")))
  .map(folder => ({ folder, pkg: JSON.parse(readFileSync(resolve(folder, "package.json"), "utf8")) }));
const byName = new Map(manifests.map(({ pkg }) => [pkg.name as string, pkg]));

test("workspace package dependencies are acyclic and resolve locally", () => {
  function check(name: string, path: string[]) {
    expect(path, [...path, name].join(" -> ")).not.toContain(name);
    const pkg = byName.get(name);
    for (const [dep, range] of Object.entries({ ...pkg.dependencies, ...pkg.peerDependencies })) {
      if (!dep.startsWith("@charterm/") && !dep.startsWith("@auroragl/")) continue;
      expect(byName.has(dep), dep).toBe(true);
      expect(range).toBe("workspace:*");
      check(dep, [...path, name]);
    }
  }
  for (const name of byName.keys()) check(name, []);
});

for (const { folder, pkg } of manifests) {
  test(`${pkg.name} imports only its own files and declared dependencies`, () => {
    const deps = Object.keys({ ...pkg.dependencies, ...pkg.peerDependencies });
    const src = resolve(folder, "src");
    for (const file of readdirSync(src, { recursive: true })) {
      if (!/\.tsx?$/.test(file) || /\.test\.tsx?$/.test(file)) continue;
      const path = resolve(src, file);
      const source = readFileSync(path, "utf8");
      for (const { fileName: spec } of ts.preProcessFile(source, true, true).importedFiles) {
        const dep = spec.split("/").slice(0, 2).join("/");
        if (byName.has(dep)) {
          const key = "." + spec.slice(dep.length);
          expect(Object.keys(byName.get(dep).exports), `${file} imports private path ${spec}`).toContain(key);
        }
        const allowed = spec.startsWith(".")
          ? resolve(dirname(path), spec).startsWith(src + sep)
          : deps.some((dep) => spec === dep || spec.startsWith(dep + "/"));
        expect(allowed, `${file} imports ${spec}`).toBe(true);
      }
    }
  });
}
