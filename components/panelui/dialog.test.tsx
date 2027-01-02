import { describe, expect, it } from "bun:test";
import React from "react";
import { renderToString } from "react-dom/server";
import {
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogList,
  DialogListGroup,
  DialogListItem,
  DialogTitle,
} from "./dialog";

describe("PanelUI Dialog", () => {
  it("renders inline inset variant with header, body, close button, and band", () => {
    const html = renderToString(
      <Dialog>
        <Dialog.Content inline size="sm">
          <Dialog.Header
            title="Rename board"
            description="Everyone on the board sees the new name."
          />
          <Dialog.Body>
            <div>Body field</div>
          </Dialog.Body>
          <Dialog.Footer>
            <Dialog.Close>Cancel</Dialog.Close>
            <button type="button">Save</button>
          </Dialog.Footer>
        </Dialog.Content>
      </Dialog>
    );

    expect(html).toContain('data-slot="dialog-content"');
    expect(html).toContain('data-variant="inset"');
    expect(html).toContain("max-w-[420px]");
    expect(html).toContain('data-slot="dialog-panel"');
    expect(html).toContain('data-slot="dialog-band"');
    expect(html).toContain('data-slot="dialog-header"');
    expect(html).toContain("pe-14");
    expect(html).toContain("Rename board");
    expect(html).toContain("Everyone on the board sees the new name.");
    expect(html).toContain('data-slot="dialog-body"');
    expect(html).toContain("Body field");
    expect(html).toContain('aria-label="Close"');
  });

  it("renders inline plain variant without close clearance when showClose is false", () => {
    const html = renderToString(
      <Dialog>
        <DialogContent inline variant="plain" size="lg" showClose={false} className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Chart Configuration</DialogTitle>
            <DialogDescription>Manage feed and overlays</DialogDescription>
          </DialogHeader>
          <DialogBody>
            <div>Form controls</div>
          </DialogBody>
          <DialogFooter>
            <DialogClose>Done</DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    );

    expect(html).toContain('data-variant="plain"');
    expect(html).toContain("sm:max-w-2xl");
    expect(html).not.toContain('data-slot="dialog-band"');
    expect(html).not.toContain('aria-label="Close"');
    expect(html).toContain("Chart Configuration");
    expect(html).toContain("Manage feed and overlays");
    expect(html).toContain('data-slot="dialog-footer"');
    expect(html).toContain("Done");
  });

  it("renders Dialog.List, ListGroup, and ListItem selection/disabled attributes", () => {
    const html = renderToString(
      <Dialog>
        <Dialog.Content inline>
          <Dialog.Body>
            <DialogList>
              <DialogListGroup label="Commands">
                <DialogListItem selected meta="Symbol">
                  XAUUSD
                </DialogListItem>
                <DialogListItem disabled meta="Offline">
                  BTCUSD
                </DialogListItem>
              </DialogListGroup>
            </DialogList>
          </Dialog.Body>
        </Dialog.Content>
      </Dialog>
    );

    expect(html).toContain('data-slot="dialog-list"');
    expect(html).toContain('role="listbox"');
    expect(html).toContain('data-slot="dialog-list-group"');
    expect(html).toContain("Commands");
    expect(html).toContain('aria-selected="true"');
    expect(html).toContain('data-selected=""');
    expect(html).toContain('aria-disabled="true"');
    expect(html).toContain("XAUUSD");
    expect(html).toContain("BTCUSD");
  });
});
