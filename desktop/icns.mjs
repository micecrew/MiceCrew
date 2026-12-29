import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
const [folder, target] = process.argv.slice(2);
function section(tag, bytes) {
  const head = Buffer.alloc(8);
  head.write(tag);
  head.writeUInt32BE(bytes.length + 8, 4);
  return Buffer.concat([head, bytes]);
}
const chunks = Object.entries({
  icp4: "16",
  icp5: "32",
  icp6: "64",
  ic07: "128",
  ic08: "256",
  ic09: "512",
  ic10: "1024",
  ic11: "32",
  ic12: "64",
  ic13: "256",
  ic14: "512",
}).map(([tag, size]) => {
  const retina = ["icp6", "ic10", "ic11", "ic12", "ic13", "ic14"].includes(tag);
  const dim = retina ? size / 2 : size;
  return section(
    tag,
    readFileSync(
      join(folder, "icon_" + dim + "x" + dim + (retina ? "@2x" : "") + ".png"),
    ),
  );
});
writeFileSync(target, section("icns", Buffer.concat(chunks)));
