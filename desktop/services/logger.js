const fs = require("fs");

function createFileLogger(logFile) {
  const stream = fs.createWriteStream(logFile, { flags: "a" });
  const write = (prefix, chunk) => {
    const text = typeof chunk === "string" ? chunk : chunk.toString();
    const line = `[${new Date().toISOString()}] ${prefix}${text}`;
    stream.write(line.endsWith("\n") ? line : `${line}\n`);
  };
  return {
    stream,
    info: (msg) => write("", msg),
    childStdout: (data) => write("[stdout] ", data),
    childStderr: (data) => write("[stderr] ", data),
    close: () => stream.end(),
  };
}

module.exports = { createFileLogger };
