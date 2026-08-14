import { NextResponse } from "next/server";
import {
  FANBASE,
  Pending,
  Token,
  cookie,
  publicOrigin,
  readCookie,
  seal,
  unseal,
} from "@/lib/auth";
import { migrate, sql } from "@/lib/db";
import { call, readable } from "@/lib/fanbase";

type Connections = {
  platforms?: Array<{ connections?: Array<{ handle?: string }> }>;
};
type Channels = { server?: string; channels?: Array<{ name: string }> };

export async function GET(request: Request) {
  const url = new URL(request.url);
  const origin = publicOrigin(request);
  let stage = "validation";

  try {
    const pending = await unseal<Pending>(readCookie(request, "mr_oauth"));
    const code = url.searchParams.get("code");
    if (!pending || !code || url.searchParams.get("state") !== pending.state) {
      return NextResponse.redirect(`${origin}/?error=oauth`);
    }

    stage = "token";
    const body = new URLSearchParams({
      grant_type: "authorization_code",
      code,
      redirect_uri: pending.redirectUri,
      client_id: pending.clientId,
      code_verifier: pending.verifier,
      resource: FANBASE.resource,
    });
    const exchange = await fetch(FANBASE.token, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body,
    });
    if (!exchange.ok) {
      console.error("FanBase token exchange failed", exchange.status, await exchange.text());
      return NextResponse.redirect(`${origin}/?error=token`);
    }

    const data = (await exchange.json()) as {
      access_token: string;
      refresh_token?: string;
      expires_in?: number;
    };
    const token: Token = {
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      clientId: pending.clientId,
      expiresAt: data.expires_in ? Date.now() + data.expires_in * 1000 : undefined,
    };

    // Connection discovery improves the first screen, but must never prevent login.
    stage = "discovery";
    let server = "Discord server";
    let channel = "general";
    try {
      const connections = readable(
        await call(token.accessToken, "list_platform_connections", {
          platforms: ["discord-bot"],
        }),
      ) as Connections;
      const channels = readable(
        await call(token.accessToken, "list_discord_channels", {}),
      ) as Channels;
      server =
        connections.platforms?.[0]?.connections?.[0]?.handle ||
        channels.server ||
        server;
      channel =
        channels.channels?.find((item) => item.name === "general")?.name ||
        channels.channels?.[0]?.name ||
        channel;
    } catch (error) {
      console.warn("Discord discovery skipped during OAuth", error);
    }

    stage = "database";
    await migrate();
    await sql()`insert into workspaces(id,token,server_name,channel_name)
      values(${pending.workspaceId},${await seal(token)},${server},${channel})
      on conflict(id) do update set
        token=excluded.token,
        server_name=excluded.server_name,
        channel_name=excluded.channel_name,
        updated_at=now()`;

    const response = NextResponse.redirect(`${origin}/?connected=1`);
    response.headers.append(
      "set-cookie",
      cookie("mr_workspace", pending.workspaceId, 60 * 60 * 24 * 90),
    );
    response.headers.append("set-cookie", cookie("mr_oauth", "", 0));
    return response;
  } catch (error) {
    console.error(`OAuth callback failed during ${stage}`, error);
    return NextResponse.redirect(
      `${origin}/?error=${encodeURIComponent(stage)}`,
    );
  }
}
