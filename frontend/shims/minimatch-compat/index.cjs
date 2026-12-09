'use strict';

// minimatch 3.x exported the matcher function itself, with the rest of the API
// hung off it; 11 exports a plain object. eslint-plugin-react and
// eslint-plugin-jsx-a11y call `require('minimatch')(path, pattern)`, so they
// get a function back here, carrying 11's API as properties.
const mm = require('minimatch-11');

function minimatch(path, pattern, options) {
    return mm.minimatch(path, pattern, options);
}

module.exports = Object.assign(minimatch, mm, { minimatch });
