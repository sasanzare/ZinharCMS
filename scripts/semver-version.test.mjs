import assert from "node:assert/strict";
import test from "node:test";

import { isSemanticVersion } from "./semver-version.mjs";

test("accepts stable, prerelease, and build metadata SemVer versions", () => {
  for (const version of [
    "0.0.0",
    "3.0.0",
    "4.0.0",
    "4.0.0-rc.1",
    "4.0.0-beta.2",
    "4.0.0+build.7",
    "4.0.0-rc.1+sha.123",
  ]) {
    assert.equal(isSemanticVersion(version), true, version);
  }
});

test("rejects malformed SemVer and leading zeros", () => {
  for (const version of [
    "v4.0.0",
    "04.0.0",
    "4.00.0",
    "4.0",
    "4.0.0-",
    "4.0.0-rc..1",
    "4.0.0-rc.01",
    "4.0.0+",
    "4.0.0+build metadata",
    "4.0.0-rc_1",
    "4.0.0\n",
  ]) {
    assert.equal(isSemanticVersion(version), false, version);
  }

  assert.equal(isSemanticVersion(null), false);
  assert.equal(isSemanticVersion(400), false);
});
