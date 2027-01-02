import { generate } from "./tree-core.js";
self.onmessage = ({ data: { data, state, seq } }) => {
  self.postMessage({ seq, plans: generate(data, state) });
};
