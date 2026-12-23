import { describe, expect, it } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import React from "react";
import { renderToString } from "react-dom/server";
import { Alert } from "./alert";
import { AlertDialog } from "./alert-dialog";
import { Avatar } from "./avatar";
import { BarChart } from "./bar-chart";
import { Checkbox } from "./checkbox";
import { Collapsible } from "./collapsible";
import { ChoiceCards } from "./choice-cards";
import { Command } from "./command";
import { DayGrid } from "./day-grid";
import { Input } from "./input";
import { Menu } from "./menu";
import { Popover } from "./popover";
import { Message } from "./message";
import { Pagination } from "./pagination";
import { PieChart } from "./pie-chart";
import { Prompt } from "./prompt";
import { RadioGroup } from "./radio-group";
import { ScrollArea } from "./scroll-area";
import { Select } from "./select";
import { Slider } from "./slider";
import { Switch } from "./switch";
import { Tabs } from "./tabs";
import { Toast } from "./toast";
import { Toolbar } from "./toolbar";
import { Tooltip } from "./tooltip";
import { Usage } from "./usage";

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
          <Popover>
            <Popover.Trigger openOnHover>Filters</Popover.Trigger>
            <Popover.Content>
              <Popover.Title>Display</Popover.Title>
            </Popover.Content>
          </Popover>
          <Collapsible defaultOpen>
            <Collapsible.Trigger>More</Collapsible.Trigger>
            <Collapsible.Content>Details</Collapsible.Content>
          </Collapsible>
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
    expect(html).toContain("Filters");
    expect(html).toContain("Details");
  });

  it("maps --color-success to var(--success) and defines all 5 PanelUI role tokens in :root and .dark", () => {
    const css = readFileSync(join(process.cwd(), "src/globals.css"), "utf8");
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

  it("renders all 14 newly installed PanelUI components SSR cleanly", () => {
    const html = renderToString(
      <Toast.Provider position="top-center" effect="timer">
        <div className="space-y-2">
          <Avatar name="Charterm Desk" size="md" shape="square" />
          <ScrollArea className="h-20">
            <div>Scrollable content</div>
          </ScrollArea>
          <AlertDialog>
            <AlertDialog.Trigger>Reset</AlertDialog.Trigger>
            <AlertDialog.Content tone="destructive">
              <AlertDialog.Title>Confirm reset</AlertDialog.Title>
              <AlertDialog.Description>Cannot undo</AlertDialog.Description>
              <AlertDialog.Footer>
                <AlertDialog.Cancel />
                <AlertDialog.Action>Confirm</AlertDialog.Action>
              </AlertDialog.Footer>
            </AlertDialog.Content>
          </AlertDialog>
          <BarChart data={[{ day: "Mon", wins: 3, losses: 1 }]} xDataKey="day">
            <BarChart.Grid />
            <BarChart.Bar dataKey="wins" color="success" />
            <BarChart.Bar dataKey="losses" color="destructive" />
            <BarChart.XAxis />
          </BarChart>
          <PieChart
            data={[
              { label: "Win", value: 7, color: "success" },
              { label: "Loss", value: 3, color: "destructive" },
            ]}
            size={140}
            innerRadius={0.6}
          >
            <PieChart.Slices />
            <PieChart.Center />
          </PieChart>
          <DayGrid
            cells={[
              { level: 0, label: "Day 1" },
              { level: 3, label: "Day 2" },
            ]}
            columns={7}
            color="success"
          />
          <Pagination count={5} page={2} onPageChange={() => {}}>
            <Pagination.Status page={2} pageSize={25} total={120} />
          </Pagination>
          <Toolbar orientation="horizontal" aria-label="Draw">
            <Toolbar.Group defaultValue="cursor" aria-label="Tools">
              <Toolbar.Tool value="cursor" label="Cursor" shortcut="Esc">
                <span>C</span>
              </Toolbar.Tool>
            </Toolbar.Group>
            <Toolbar.Separator />
            <Toolbar.Button label="Undo">
              <span>U</span>
            </Toolbar.Button>
          </Toolbar>
          <Message from="assistant">
            <Message.Content>
              <Message.Bubble>
                <Message.BubbleContent>Setup verified</Message.BubbleContent>
              </Message.Bubble>
            </Message.Content>
          </Message>
          <Usage limit={128_000} value={4_000} label="Session context">
            <Usage.Trigger variant="ring" />
            <Usage.Content>
              <Usage.Summary label="Context" unit="tokens" />
            </Usage.Content>
          </Usage>
          <ChoiceCards defaultValue="dark" aria-label="Theme">
            <ChoiceCards.Item value="dark">
              <ChoiceCards.Media>
                <span>D</span>
              </ChoiceCards.Media>
              <ChoiceCards.Label>AMOLED</ChoiceCards.Label>
            </ChoiceCards.Item>
          </ChoiceCards>
          <RadioGroup defaultValue="structure" aria-label="Stop placement">
            <RadioGroup.Card value="structure">
              <RadioGroup.CardBody>
                <RadioGroup.CardTitle>Structure</RadioGroup.CardTitle>
              </RadioGroup.CardBody>
            </RadioGroup.Card>
          </RadioGroup>
          <Checkbox checked label="HTF Bias" color="success" />
        </div>
      </Toast.Provider>,
    );

    expect(html).toContain("Scrollable content");
    expect(html).toContain("Setup verified");
    expect(html).toContain("AMOLED");
    expect(html).toContain("Structure");
    expect(html).toContain('role="checkbox"');
  });

  it("keeps ThreadContextUsage useAuiState selector referentially stable (no React #185 loop)", () => {
    const threadSrc = readFileSync(
      join(process.cwd(), "components/assistant-ui/thread.tsx"),
      "utf8",
    );
    expect(threadSrc).toContain("const messages = useAuiState((s) => s.thread.messages);");
    expect(threadSrc).not.toMatch(/useAuiState\(\(s\)\s*=>\s*\{[\s\S]*?return\s*\{\s*userTokens/);
  });

  it("renders BarChart with explicit pixel height without aspect-ratio", () => {
    const html = renderToString(
      <BarChart data={[{ day: "Mon", wins: 3, losses: 1 }]} xDataKey="day" height={176}>
        <BarChart.Grid rows={4} />
        <BarChart.Bar dataKey="wins" color="success" />
        <BarChart.Bar dataKey="losses" color="destructive" />
        <BarChart.XAxis />
        <BarChart.YAxis ticks={4} />
        <BarChart.Tooltip />
      </BarChart>,
    );
    expect(html).toContain("height:176px");
    expect(html).not.toContain("aspect-ratio");
  });

  it("marks non-button Base UI controls with data-base-ui-swipe-ignore so Drawer sheets never hijack clicks", () => {
    const html = renderToString(
      <div>
        <Switch label="Swipe safe switch" defaultChecked />
        <Checkbox label="Swipe safe checkbox" defaultChecked />
        <RadioGroup defaultValue="a" aria-label="Swipe safe radio">
          <RadioGroup.Card value="a">
            <RadioGroup.CardBody>
              <RadioGroup.CardTitle>Option A</RadioGroup.CardTitle>
            </RadioGroup.CardBody>
          </RadioGroup.Card>
        </RadioGroup>
        <ChoiceCards defaultValue="x" aria-label="Swipe safe choice">
          <ChoiceCards.Item value="x">
            <ChoiceCards.Label>Choice X</ChoiceCards.Label>
          </ChoiceCards.Item>
        </ChoiceCards>
        <Slider label="Volume" defaultValue={50} min={0} max={100} />
      </div>,
    );

    const matches = html.match(/data-base-ui-swipe-ignore/g) ?? [];
    expect(matches.length).toBe(5);
  });

  it("standardizes interactive sliders on PanelUI Slider with AMOLED track contrast and Slider.Step", () => {
    const timelineSrc = readFileSync(
      join(process.cwd(), "components/desk/session-timeline.tsx"),
      "utf8",
    );
    expect(timelineSrc).toContain("@/components/panelui/slider");
    expect(timelineSrc).not.toContain("RangeMeter");

    const fillHtml = renderToString(
      <Slider label="Volume" defaultValue={0} min={0} max={100} />,
    );
    expect(fillHtml).toContain("ring-border/70");
    expect(fillHtml).toContain("dark:bg-foreground/[0.07]");

    const lineHtml = renderToString(
      <Slider variant="line" color="info" label="Scrubber" defaultValue={60} min={0} max={120} step={15}>
        <Slider.Step by={-15} aria-label="Back">
          <span>-</span>
        </Slider.Step>
        <Slider.Step by={15} aria-label="Forward">
          <span>+</span>
        </Slider.Step>
      </Slider>,
    );
    expect(lineHtml).toContain('data-variant="line"');
    expect(lineHtml).toContain('data-slot="slider-step"');
  });

  it("renders PanelUI Prompt SSR cleanly without backdrop-blur", () => {
    const promptDir = join(process.cwd(), "components/panelui/prompt");
    const promptSrc = readdirSync(promptDir)
      .filter((name) => /\.(ts|tsx)$/.test(name))
      .map((name) => readFileSync(join(promptDir, name), "utf8"))
      .join("\n");
    expect(promptSrc).not.toContain("backdrop-blur");

    const html = renderToString(
      <Prompt defaultValue="/" status="streaming" onStop={() => {}}>
        <Prompt.Banner open>
          <span>From desk</span>
          <Prompt.BannerAction>Insert</Prompt.BannerAction>
        </Prompt.Banner>
        <Prompt.Tasks open title="Analyzing XAUUSD">
          <Prompt.Task status="done">SMC Structure</Prompt.Task>
          <Prompt.Task status="active">Economic Calendar</Prompt.Task>
        </Prompt.Tasks>
        <Prompt.Commands
          items={[{ value: "plan", label: "/plan", keywords: ["/p"] }]}
        />
        <Prompt.Field>
          <Prompt.Attachments />
          <Prompt.Textarea placeholder="Ask anything" />
          <Prompt.Footer>
            <Prompt.Tools>
              <Prompt.Menu>
                <Prompt.AttachItem />
              </Prompt.Menu>
              <Prompt.Tool label="Thinking" showLabel pressed onPressedChange={() => {}} />
              <Prompt.Model
                items={[{ value: "deepseek-flash", label: "DeepSeek Flash" }]}
                value="deepseek-flash"
              />
            </Prompt.Tools>
            <Prompt.Submit />
          </Prompt.Footer>
        </Prompt.Field>
        <Prompt.Status>Writing</Prompt.Status>
        <Prompt.Context>
          <Prompt.ContextItem>XAUUSD · M15</Prompt.ContextItem>
        </Prompt.Context>
        <Prompt.Hint />
      </Prompt>,
    );

    expect(html).toContain('data-slot="prompt"');
    expect(html).toContain('data-slot="prompt-tasks"');
    expect(html.replace(/<!--[\s\S]*?-->/g, "")).toContain("1/2");
    expect(html).toContain('data-slot="prompt-commands"');
    expect(html).toContain("DeepSeek Flash");
    expect(html).toContain("XAUUSD · M15");
  });

  it("wires reusable auto-scroll active item support into Tabs.List and scrollable filter strips", () => {
    const html = renderToString(
      <Tabs variant="pills" defaultValue="crypto">
        <Tabs.List aria-label="Asset filter" scrollAlign="center" className="w-40">
          <Tabs.Trigger value="all">All</Tabs.Trigger>
          <Tabs.Trigger value="metals">Metals</Tabs.Trigger>
          <Tabs.Trigger value="crypto">Crypto</Tabs.Trigger>
        </Tabs.List>
      </Tabs>,
    );

    expect(html).toContain('data-slot="tabs-list"');
    expect(html).toContain('data-active');
    expect(html).toContain("Crypto");

    const tabsSrc = readFileSync(join(process.cwd(), "components/panelui/tabs.tsx"), "utf8");
    const hookSrc = readFileSync(join(process.cwd(), "hooks/use-active-scroll-into-view.ts"), "utf8");
    const inspectorSrc = readFileSync(join(process.cwd(), "components/panelui/inspector.tsx"), "utf8");
    const dockSrc = readFileSync(
      join(process.cwd(), "components/panels/terminal-canvas/terminal-bottom-dock.tsx"),
      "utf8",
    );
    expect(tabsSrc).toContain("useActiveScrollIntoView");
    expect(hookSrc).toContain("isPointerPressing");
    expect(hookSrc).toContain("lastInputWasKeyboard");
    expect(inspectorSrc).toContain("useActiveScrollIntoView");
    expect(dockSrc).not.toContain("e.currentTarget.scrollIntoView");
  });
});
