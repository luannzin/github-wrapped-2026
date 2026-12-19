import { expect, test } from "bun:test";
import { breakName } from "./facts";

test("a long name breaks where its words end, and no letter is lost", () => {
  expect(breakName("garden")).toBe("garden");
  expect(breakName("Jupyter Notebook")).toBe("Jupyter\nNotebook");
  expect(breakName("github-wrapped")).toBe("github-\nwrapped");
  expect(breakName("MyVeryLongCamelCaseName")).toBe(
    "MyVeryLong\nCamelCaseName",
  );
  expect(breakName(".supercalifragilistic")).toBe(".supercalifragilistic");
  for (const name of [
    "awesome-kubernetes-operator-boilerplate-for-typescript",
    "curso-de-programacao-orientada-a-objetos-com-java-e-spring-boot-2026",
    "sistemadegerenciamentodecondominiosresidenciais",
  ]) {
    const lines = breakName(name).split("\n");
    expect(lines.join("")).toBe(name);
    expect(Math.max(...lines.map(({ length }) => length))).toBeLessThan(25);
  }
});
