import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import React from "react";
import { renderToString } from "react-dom/server";
import { Alert } from "./alert";
import { Command } from "./command";
import { Input } from "./input";
import { Menu } from "./menu";
import { Select } from "./select";
import { Switch } from "./switch";
import { Tabs } from "./tabs";
import { Tooltip } from "./tooltip";

describe("PanelUI newly installed primitives & theme token parity", () => {
  it("renders Alert, Switch, Tabs, Input, Select, Menu, Tooltip, and Command SSR cleanly", () => {
    const html = renderToString(
      <Tooltip.Provider>
        <div>
          <Alert tone="warning" variant="plain">
            <Alert.Icon />
            <Alert.Title>High impact news</Alert.Title>
            <Alert.Description>Lockout active</Alert.Description>
          </Alert>
          <Switch label="Auto sync" defaultChecked color="success" />
          <Tabs defaultValue="a">
            <Tabs.List aria-label="Views">
              <Tabs.Trigger value="a">Alpha</Tabs.Trigger>
              <Tabs.Trigger value="b">Beta</Tabs.Trigger>
            </Tabs.List>
            <Tabs.Content value="a">Panel A</Tabs.Content>
          </Tabs>
          <Input.Group>
            <Input aria-label="Search" placeholder="XAUUSD" />
          </Input.Group>
          <Select items={[{ value: "m5", label: "M5" }]} defaultValue="m5">
            <Select.Trigger>
              <Select.Value placeholder="TF" />
            </Select.Trigger>
            <Select.Content>
              <Select.Item value="m5">M5</Select.Item>
            </Select.Content>
          </Select>
          <Menu>
            <Menu.Trigger>Actions</Menu.Trigger>
            <Menu.Content>
              <Menu.Item>Refresh</Menu.Item>
            </Menu.Content>
          </Menu>
          <Tooltip>
            <Tooltip.Trigger>Info</Tooltip.Trigger>
            <Tooltip.Content>Details</Tooltip.Content>
          </Tooltip>
          <Command label="Palette">
            <Command.Input placeholder="Find..." />
            <Command.List>
              <Command.Group heading="Symbols">
                <Command.Item value="XAUUSD">XAUUSD</Command.Item>
              </Command.Group>
              <Command.Empty>No match</Command.Empty>
            </Command.List>
          </Command>
        </div>
      </Tooltip.Provider>,
    );

    expect(html).toContain("High impact news");
    expect(html).toContain('role="switch"');
    expect(html).toContain("Panel A");
    expect(html).toContain("XAUUSD");
  });

  it("maps --color-success to var(--success) and defines all 5 PanelUI role tokens in :root and .dark", () => {
    const css = readFileSync(join(process.cwd(), "app/globals.css"), "utf8");
    expect(css).toContain("--color-success: var(--success);");
    const rootBlock = css.slice(css.indexOf(":root {"), css.indexOf(".dark {"));
    const darkBlock = css.slice(css.indexOf(".dark {"), css.indexOf(".scrollbar-none"));
    for (const token of ["--primary:", "--info:", "--success:", "--warning:", "--destructive:"]) {
      expect(rootBlock).toContain(token);
      expect(darkBlock).toContain(token);
    }
  });

  it("removes hardcoded #030405 hex surfaces from PanelUI Dialog", () => {
    const dialogSrc = readFileSync(
      join(process.cwd(), "components/panelui/dialog.tsx"),
      "utf8",
    );
    expect(dialogSrc).not.toContain("#030405");
  });
});
