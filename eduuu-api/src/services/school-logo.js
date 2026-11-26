function invalidLogo(message) {
  const error = new Error(message);
  error.status = 400;
  return error;
}

function validateSchoolLogo(dataUrl) {
  if (typeof dataUrl !== 'string') {
    throw invalidLogo('School logo must be an image data URL.');
  }
  if (!dataUrl) return '';
  const match = dataUrl.match(/^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/);
  if (!match) throw invalidLogo('School logo must be a PNG, JPEG, or WebP image.');

  const image = Buffer.from(match[2], 'base64');
  if (image.length > 1024 * 1024) throw invalidLogo('School logo must be no larger than 1 MB.');
  const isPng = match[1] === 'png' && image.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'));
  const isJpeg = match[1] === 'jpeg' && image[0] === 0xff && image[1] === 0xd8 && image[2] === 0xff;
  const isWebp = match[1] === 'webp' && image.toString('ascii', 0, 4) === 'RIFF' &&
    image.toString('ascii', 8, 12) === 'WEBP';
  if (!isPng && !isJpeg && !isWebp) {
    throw invalidLogo('School logo file contents do not match its image type.');
  }
  return dataUrl;
}

module.exports = { validateSchoolLogo };
