"use strict";

function escapePsLiteral(value) {
  return String(value).replace(/['\u2018\u2019\u201A\u201B]/g, (quote) => quote + quote);
}

module.exports = { escapePsLiteral };
