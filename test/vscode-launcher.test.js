"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { findVsCodeExecutable } = require("../lib/vscode-launcher");

test("resolves the official per-user executable before looking up other editors on PATH", () => {
  const userCode = "C:\\Users\\Test\\AppData\\Local\\Programs\\Microsoft VS Code\\Code.exe";
  const environment = { LOCALAPPDATA: "C:\\Users\\Test\\AppData\\Local", PATH: "C:\\Cursor\\bin" };
  assert.equal(findVsCodeExecutable(environment, file => file === userCode), userCode);
});

test("resolves Code.exe adjacent to a Windows CLI shim without invoking the shim", () => {
  const code = "D:\\Dev Apps\\VS Code\\Code.exe";
  const paths = new Set([code, "D:\\Dev Apps\\VS Code\\bin\\code.cmd", "C:\\Cursor\\bin\\code.cmd"]);
  const env = { Path: 'C:\\Cursor\\bin;"D:\\Dev Apps\\VS Code\\bin";.\\unsafe-bin' };
  assert.equal(findVsCodeExecutable(env, file => paths.has(file)), code);
  paths.delete(code);
  assert.equal(findVsCodeExecutable(env, file => paths.has(file)), "");
});
