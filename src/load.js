// Loads a multilingual string file and turns it into plain objects.
//
// The file format (one file per game, every language side by side):
//
//   <strings game="star-harbor" source="en">
//     <string key="ui.spin" maxLength="10">
//       <text lang="en">Spin</text>
//       <text lang="de">Drehen</text>
//     </string>
//   </strings>
//
// loadXml returns:
//   wellFormed: false when the XML can't be parsed; nothing else is filled in then
//   root:      { name, attrs, line }
//   strings:   [{ key, maxLength, line, texts: [{ lang, text, line }] }]
//              key, maxLength and lang are null when the attribute is missing
//   findings:  [{ severity, file, line, lang, key, message }]
//
// Line numbers come from the parser itself: with `captureMetaData` it records
// where each element starts, and we turn that character offset into a line.

import fs from 'node:fs';
import { XMLParser, XMLValidator } from 'fast-xml-parser';

const META = XMLParser.getMetaDataSymbol();

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '',
  preserveOrder: true, // keeps elements in file order, each with its own position
  captureMetaData: true, // records where each element starts
  parseTagValue: false, // "007" stays the text "007", not the number 7
  parseAttributeValue: false,
  trimValues: false, // leading and trailing spaces are something we check
});

export function loadFile(filePath) {
  return loadXml(fs.readFileSync(filePath, 'utf8'), filePath);
}

export function loadXml(content, file) {
  // Pass 1: is the file well-formed XML at all?
  // The validator stops at the first problem and tells us where it is.
  const result = XMLValidator.validate(content);
  if (result !== true) {
    const { line, msg } = result.err;
    return {
      wellFormed: false,
      root: null,
      strings: [],
      findings: [finding('error', file, line, null, null, `The file is not well-formed XML: ${msg}`)],
    };
  }

  // Pass 2: read the elements, with their positions.
  const lineOf = lineFinder(content);
  const rootNode = parser.parse(content).find((node) => !tagOf(node).startsWith('?'));
  const root = {
    name: tagOf(rootNode),
    attrs: rootNode[':@'] ?? {},
    line: lineOf(rootNode[META].startIndex),
  };

  const strings = childrenNamed(rootNode, 'string').map((stringNode) => {
    const attrs = stringNode[':@'] ?? {};
    return {
      key: attrs.key ?? null,
      maxLength: attrs.maxLength ?? null,
      line: lineOf(stringNode[META].startIndex),
      texts: childrenNamed(stringNode, 'text').map((textNode) => ({
        lang: textNode[':@']?.lang ?? null,
        text: textOf(textNode),
        line: lineOf(textNode[META].startIndex),
      })),
    };
  });

  return { wellFormed: true, root, strings, findings: [] };
}

// With preserveOrder, each node is { tagName: [children], ':@': attributes }.
function tagOf(node) {
  return Object.keys(node).find((name) => name !== ':@');
}

function childrenNamed(node, name) {
  return node[tagOf(node)].filter((child) => tagOf(child) === name);
}

// All the text inside an element. Entities such as &amp; are already decoded.
function textOf(node) {
  return node[tagOf(node)].map((child) => child['#text'] ?? '').join('');
}

// Returns a function that turns a character offset into a line number (from 1).
function lineFinder(content) {
  const lineStarts = [0];
  for (let i = 0; i < content.length; i++) {
    if (content[i] === '\n') lineStarts.push(i + 1);
  }
  return (offset) => {
    let line = 0;
    while (line + 1 < lineStarts.length && lineStarts[line + 1] <= offset) line++;
    return line + 1;
  };
}

export function finding(severity, file, line, lang, key, message) {
  return { severity, file, line, lang, key, message };
}
