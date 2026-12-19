// All the pictures at once: the ones that fit in one share of a phone, and one
// file with all of them for a computer. Pure.

/** Chrome takes ten files in a share, and says nothing about the others. */
export const MOST = 10;
/** Who stays home when they don't all fit, the first ones first: what people
 *  post the least. */
const SHY = ["weekday", "age", "projects", "night"];

/** The pictures of one share: the card that says it all goes first, and the
 *  rest in the order of the story. */
export function choose<T extends { id: string }>(all: T[], most = MOST): T[] {
  const left = SHY.filter((shy) => all.some(({ id }) => id === shy));
  left.length = Math.min(left.length, Math.max(0, all.length - most));
  const [first, rest] = [true, false].map((sums) =>
    all.filter(({ id }) => !left.includes(id) && (id === "card") === sums),
  );
  return [...first, ...rest].slice(0, most);
}

const TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
  let sum = n;
  for (let bit = 0; bit < 8; bit++)
    sum = sum & 1 ? (sum >>> 1) ^ 0xedb88320 : sum >>> 1;
  return sum;
});
/** A piece at a time: a whole film would hold the page for a second. */
async function checksum(file: File) {
  const MEGA = 2 ** 20;
  let sum = 0xffffffff;
  for (let from = 0; from < file.size; from += MEGA) {
    const piece = await file.slice(from, from + MEGA).arrayBuffer();
    for (const byte of new Uint8Array(piece))
      sum = TABLE[(sum ^ byte) & 255] ^ (sum >>> 8);
  }
  return ~sum >>> 0;
}

/** A zip with the files as they are: pictures and films don't get any smaller. */
export async function zip(files: File[], name: string): Promise<File> {
  // every number of a zip is in halves of 16 bits, and the array cuts them
  const long = (value: number) => [value, value >>> 16];
  const parts: BlobPart[] = [];
  const index: BlobPart[] = [];
  let [offset, listed] = [0, 0];
  for (const file of files) {
    const title = new TextEncoder().encode(file.name);
    const sum = await checksum(file);
    const size = long(file.size);
    const about = [
      ...[20, 0x800, 0], // names in UTF-8, nothing compressed
      ...[0, 0x21], // 1 January 1980, the first day there is for a zip
      ...[...long(sum), ...size, ...size, title.length, 0],
    ];
    const head = Uint16Array.of(0x4b50, 0x0403, ...about);
    const entry = Uint16Array.of(
      ...[0x4b50, 0x0201, 20, ...about],
      ...[0, 0, 0, 0, 0, ...long(offset)],
    );
    parts.push(head, title, file);
    index.push(entry, title);
    offset += head.byteLength + title.length + file.size;
    listed += entry.byteLength + title.length;
  }
  const { length } = files;
  const end = Uint16Array.of(
    ...[0x4b50, 0x0605, 0, 0, length, length],
    ...[...long(listed), ...long(offset), 0],
  );
  return new File([...parts, ...index, end], name, { type: "application/zip" });
}
