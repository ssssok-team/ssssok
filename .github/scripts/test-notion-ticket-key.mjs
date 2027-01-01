import test from "node:test";
import assert from "node:assert/strict";
import { findTicketPage } from "./notion-ticket-key.mjs";

const issue = { number: 1, html_url: "https://github.com/team/service/issues/1" };
const current = { properties: { "Issue URL": { url: issue.html_url } } };
const old = { properties: { "Issue URL": { url: "https://github.com/old/service/issues/1" } } };
function find(results, input = issue) {
  return findTicketPage(input, "team/service", "tickets", async (path, { body }) => {
    assert.equal(path, "/databases/tickets/query");
    assert.deepEqual(body.filter, { property: "Issue URL", url: { equals: issue.html_url } });
    return { results };
  });
}

test("정확히 일치하는 티켓을 갱신한다", async () => assert.equal(await find([current]), current));
test("일치하는 URL이 없으면 새 티켓을 만든다", async () => assert.equal(await find([]), null));
test("번호가 같은 다른 저장소의 티켓은 거부한다", () => assert.rejects(find([old]), /일치하지/));
test("중복 티켓은 거부한다", () => assert.rejects(find([current, current]), /여러 티켓/));
test("잘못된 이벤트 URL은 조회 전에 거부한다", () => assert.rejects(find([], { number: 1 }), /현재 저장소/));
