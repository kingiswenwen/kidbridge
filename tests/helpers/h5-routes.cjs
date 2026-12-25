const fs = require('node:fs')
const path = require('node:path')

// All conditional routes in this manifest are H5-only. Retain their contents.
const manifest = fs.readFileSync(path.join(__dirname, '../../src/pages.json'), 'utf8')
module.exports = JSON.parse(manifest.replace(/^\s*\/\/\s*#(?:ifdef H5|endif)\s*$/gm, '')).pages
