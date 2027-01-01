import { test } from "node:test";
import assert from "node:assert/strict";
import { isCounted, plain } from "../lib/counted.ts";

test("only public pages are counted, without what follows a ?", () => {
  for (const p of ["/", "/shop", "/members-day", "/challenges/1"]) assert.ok(isCounted(p), p);
  for (const p of ["/office", "/office/members/1", "/member", "/member/listings", "/shop/order/3f2a-77"]) assert.ok(!isCounted(p), p);
  assert.equal(plain("https://example.com/sign-in?email=a@example.com#x"), "https://example.com/sign-in");
});
