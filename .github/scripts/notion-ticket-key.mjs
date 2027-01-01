export async function findTicketPage(issue, repository, ticketDbId, notion) {
  const url = `https://github.com/${repository}/issues/${issue.number}`;
  if (!Number.isSafeInteger(issue.number) || issue.number <= 0 || issue.html_url !== url) {
    throw new Error("현재 저장소의 이슈 URL을 확인할 수 없습니다.");
  }

  const { results, has_more } = await notion(`/databases/${ticketDbId}/query`, {
    method: "POST",
    body: {
      filter: { property: "Issue URL", url: { equals: url } },
      page_size: 2,
    },
  });
  if (has_more || results.length > 1) {
    throw new Error("같은 이슈 URL에 여러 티켓이 연결되어 있습니다.");
  }
  if (results.length && results[0].properties?.["Issue URL"]?.url !== url) {
    throw new Error("조회한 티켓과 이슈 URL이 일치하지 않습니다.");
  }
  return results[0] ?? null;
}
