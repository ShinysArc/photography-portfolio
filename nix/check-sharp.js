// Resizes a photo with the packaged sharp: node check-sharp.js <app folder> <photo>
const { createRequire } = require('node:module');

const [app, photo] = process.argv.slice(2);
const sharp = createRequire(`${app}/server.js`)('sharp');

(async () => {
  const { data, info } = await sharp(photo).resize(640).webp().toBuffer({ resolveWithObject: true });
  if (info.width !== 640 || !data.length) throw new Error(`unexpected result: ${JSON.stringify(info)}`);
  console.log(`sharp works: ${info.width}x${info.height}, ${data.length} bytes`);
})();
