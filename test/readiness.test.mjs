import test from "node:test";
import assert from "node:assert/strict";
import { checkAdmin, checkAssistantRoutes } from "../src/readiness.mjs";
import { metadata } from "../src/auth.mjs";
const origin = "https://desk.demo.workers.dev";
const issuer = "https://demo.cloudflareaccess.com";
const meta = "/.well-known/oauth-protected-resource/mcp";
const route = async (url, options) => {
  assert.equal(options.method, "GET");
  assert.equal(options.redirect, "manual");
  assert.equal(options.credentials, "omit");
  assert.equal(options.headers, undefined);
  const address = new URL(url);
  assert.equal(address.origin, origin);
  switch (address.pathname) {
    case "/admin":
      return Response.redirect(issuer + "/login", 302);
    case "/mcp":
      return new Response(null, {
        status: 401,
        headers: {
          "WWW-Authenticate":
            'Bearer resource_metadata="' + origin + meta + '", scope="tasks"',
        },
      });
    case meta:
      return Response.json({
        resource: origin + "/mcp",
        authorization_servers: [origin],
      });
    case "/.well-known/oauth-authorization-server":
      return Response.json(metadata(origin));
    default:
      throw Error("unexpected request");
  }
};
test("部署時驗證管理入口與助理入口分開，不傳送登入資訊", async () => {
  await checkAdmin(origin, issuer, route);
  await checkAssistantRoutes(origin, route);
});
test("管理入口未受保護、團隊不符或 Access 攔截助理時拒絕完成設定", async () => {
  await assert.rejects(
    checkAdmin(origin, issuer, async () => Response.json({})),
    /admin/,
  );
  await assert.rejects(
    checkAdmin(origin, "https://another.cloudflareaccess.com", route),
    /admin/,
  );
  await assert.rejects(
    checkAssistantRoutes(origin, async () =>
      Response.redirect(issuer + "/login", 302),
    ),
    /mcp/,
  );
  await assert.rejects(
    checkAssistantRoutes(origin, async (u, o) =>
      u.endsWith("authorization-server")
        ? Response.json({
            ...metadata(origin),
            token_endpoint: "https://other.invalid",
          })
        : route(u, o),
    ),
    /OAuth/,
  );
});
