import * as reader from "./read-engine.js";

if (document.documentElement.dataset.readerType) {
  const state = /** @type {typeof globalThis & { IDToolReader?: typeof reader }} */ (globalThis);
  state.IDToolReader = reader;
} else {
  void import("./main.js");
}
