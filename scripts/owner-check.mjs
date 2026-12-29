// Called only after the operator explicitly chooses --verify-owner.
export async function verifyOwner(state, token, request = fetch) {
  const url = state.origin + "/admin";
  const access = await token(url);
  const r = await request(url, {
    method: "GET",
    redirect: "manual",
    signal: AbortSignal.timeout(15000),
    headers: { "cf-access-token": access, "x-hub": "probe" },
  });
  if (!r.ok) {
    await r.body?.cancel();
    throw Error(
      "Owner verification failed. Sign in, then check the Access policy, email, team URL and AUD.",
    );
  }
  const body = await r.json();
  if (body.ok !== true || body.database !== true || body.files !== state.files)
    throw Error(
      "Unexpected database or R2 binding. Review the deployed configuration.",
    );
}
