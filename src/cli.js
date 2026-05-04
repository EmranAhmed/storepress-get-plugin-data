#!/usr/bin/env node
import { parseArgs } from 'node:util';
import { getPluginData, findPluginEntry } from './index.js';

const {values, positionals} = parseArgs({
    options          : {
        cwd    : {type : 'string', default : process.cwd()},
        file   : {type : 'string'},
        format : {type : 'string', default : 'json'},
        help   : {type : 'boolean', short : 'h'},
    },
    allowPositionals : true,
});

if (values.help) {
    process.stdout.write(`
Usage: get-plugin-data [field] [options]

  Auto-detects the WP plugin entry file in --cwd (default: current dir)
  and prints header data.

  field             Field to print (e.g. Version, TextDomain). Omit for all.
  --cwd <path>      Directory to search
  --file <path>     Parse this file directly, skip auto-detect
  --format <fmt>    json (default) | env | line
  -h, --help        Show this help

Examples:
  npx -y @storepress/get-plugin-data Version
  npx -y @storepress/get-plugin-data TextDomain
  npx -y @storepress/get-plugin-data --format=env
  eval "$(npx -y @storepress/get-plugin-data --format=env)"
`);
    process.exit(0);
}

const entryFile = values.file ?? (await findPluginEntry(values.cwd));
if (!entryFile) {
    process.stderr.write(`No WP plugin entry file found in ${values.cwd}\n`);
    process.exit(1);
}

const data  = await getPluginData(entryFile);
const field = positionals[0];

if (field) {
    const key = Object.keys(data).find(
        (k) => k.toLowerCase() === field.toLowerCase()
    );
    process.stdout.write((key ? data[key] : '') + '\n');
}
else if (values.format === 'env') {
    for (const [k, v] of Object.entries(data)) {
        if (v) {
            process.stdout.write(`WP_${k.toUpperCase()}=${JSON.stringify(v)}\n`);
        }
    }
}
else if (values.format === 'line') {
    for (const [k, v] of Object.entries(data)) {
        if (v) {
            process.stdout.write(`${k}\t${v}\n`);
        }
    }
}
else {
    process.stdout.write(JSON.stringify(data, null, 2) + '\n');
}
