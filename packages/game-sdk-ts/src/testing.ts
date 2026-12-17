// The `/testing` entry: a fake parent Wrapper for a studio's unit tests
// (RFC-013 decision 32). No production bundle imports it.

export {
  createFakeWrapper,
  type FakeWrapper,
  type FakeWrapperOptions,
} from "./fake-wrapper.ts";
