import { useMemo, useState, type ReactNode } from "react";
import {
  CircleAlert,
  CircleCheck,
  LogIn,
  LogOut,
  Plus,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardLabel } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { Toaster } from "@/components/ui/sonner";
import { EmojiPicker } from "@/components/EmojiPicker";
import { Page, Row, Stack } from "@/components/Page";
import { SortableList } from "@/components/SortableList";
import { useAuth } from "@/hooks-auth";
import { KEY_DRAFT, launch } from "@/lib/boot";
import { visibleErrors } from "@/lib/last-errors";
import { REDIRECT_URI } from "@/lib/oauth";
import {
  MAX_CANNED,
  MAX_CANNED_LEN,
  buildPayload,
  buildSignOutPayload,
  closeUrl,
  rowErrors,
  type CannedRow,
  type ContactRow,
  type Draft,
  type Settings,
} from "@/lib/settings";

const SETUP_URL =
  "https://github.com/afwolfe/patch/blob/main/patch/OAUTH_SETUP.md";
const SHORTCUT_URL =
  "https://www.icloud.com/shortcuts/adfee071536340ff8638f53fba50ad56";
const iconButton = "size-10 min-h-0 shrink-0 px-0";

let seq = 0;
const uid = () => `r${seq++}`;

const blankContact = (): ContactRow => ({
  id: uid(),
  name: "",
  phone: "",
  emoji: "",
});

function toDraft(s: Settings): Draft {
  return {
    contacts: s.contacts.length
      ? s.contacts.map((c) => ({ ...c, id: uid() }))
      : [blankContact()],
    canned: s.cannedMessages.map((text) => ({ id: uid(), text })),
    targetEmail: s.targetEmail,
    quitAfterSend: s.quitAfterSend,
    allLowercase: s.allLowercase,
    removeTrailingPeriod: s.removeTrailingPeriod,
  };
}

function insertAt<T>(list: T[], index: number, item: T): T[] {
  const next = list.slice();
  next.splice(Math.min(index, next.length), 0, item);
  return next;
}

function StatusStrip({
  signedIn,
  pending,
  error,
  lastAuthError,
  lastSendError,
  justSignedOut,
  onSignIn,
  onSignOut,
}: {
  signedIn: boolean;
  pending: boolean;
  error: string | null;
  lastAuthError: string | null;
  lastSendError: string | null;
  onSignIn: () => void;
  justSignedOut: boolean;
  onSignOut: () => void;
}) {
  const ok = pending || signedIn;
  const title = pending
    ? "Signed in"
    : signedIn
      ? "Signed in"
      : "Sign-in needed";
  const hint = pending
    ? "Save to send it to your watch."
    : signedIn
      ? null
      : "Patch cannot send messages until you sign in.";
  return (
    <Card className="mt-4">
      <Stack>
        <div className="flex items-start gap-3">
          {ok ? (
            <CircleCheck
              className="mt-0.5 size-5 shrink-0 text-accent"
              aria-hidden
            />
          ) : (
            <CircleAlert
              className="mt-0.5 size-5 shrink-0 text-danger"
              aria-hidden
            />
          )}
          <div className="min-w-0">
            <div className="text-base font-medium leading-snug">{title}</div>
            {hint && <div className="mt-0.5 text-sm text-muted">{hint}</div>}
          </div>
        </div>
        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}
        {lastAuthError && (
          <p className="break-words text-sm text-danger">
            Last error: {lastAuthError}
          </p>
        )}
        {lastSendError && (
          <p className="break-words text-sm text-danger">
            Last send error: {lastSendError}
          </p>
        )}
        <div className="flex gap-2">
          <Button
            className="flex-1"
            variant={ok ? "outline" : "primary"}
            onClick={onSignIn}
          >
            <LogIn className="size-5" aria-hidden />
            {ok ? "Sign in again" : "Sign in with Microsoft"}
          </Button>
          {ok && (
            <Button className="flex-1" variant="outline" onClick={onSignOut}>
              <LogOut className="size-5" aria-hidden />
              Sign out
            </Button>
          )}
        </div>
        {(ok || justSignedOut) && (
          <p className="text-sm text-muted">
            {justSignedOut
              ? "Signed out. No save needed."
              : "Sign out clears this phone’s tokens. To revoke them, remove Patch at"}{" "}
            {!justSignedOut && (
              <>
                <a
                  className="font-semibold text-foreground underline underline-offset-2"
                  href="https://myapps.microsoft.com"
                >
                  myapps.microsoft.com
                </a>{" "}
                (work) or{" "}
                <a
                  className="font-semibold text-foreground underline underline-offset-2"
                  href="https://account.microsoft.com/privacy/app-access"
                >
                  account.microsoft.com
                </a>{" "}
                (personal).
              </>
            )}
          </p>
        )}
      </Stack>
    </Card>
  );
}

function Section({
  title,
  count,
  children,
}: {
  title: string;
  count?: string;
  children: ReactNode;
}) {
  return (
    <>
      <CardLabel className="flex items-baseline justify-between">
        {title}
        {count && (
          <span className="font-normal normal-case tracking-normal">
            {count}
          </span>
        )}
      </CardLabel>
      {children}
    </>
  );
}

export function SettingsPage({ theme }: { theme: "light" | "dark" }) {
  const [draft, setDraft] = useState<Draft>(() => toDraft(launch.settings));
  const graph = launch.settings.graph;
  const graphAuth = launch.settings.graphAuth;
  const [signedOut, setSignedOut] = useState(false);
  const pending = !!graphAuth?.code && !signedOut;
  const payload = () => buildPayload(draft, graph, null);
  const auth = useAuth(payload);
  const shownErrors = visibleErrors({
    signedIn: launch.authState === 1 && !signedOut,
    authError: launch.authError,
    sendError: launch.sendError,
  });

  const baseline = useMemo(
    () => JSON.stringify(buildPayload(toDraft(launch.settings), graph, null)),
    [graph],
  );
  const errors = rowErrors(draft.contacts);
  const invalid = Object.keys(errors).length > 0;
  const dirty =
    pending || launch.fromDraft || JSON.stringify(payload()) !== baseline;

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) =>
    setDraft((d) => ({ ...d, [k]: v }));
  const save = () =>
    location.assign(closeUrl(buildPayload(draft, graph, graphAuth)));
  // PKJS owns the tokens, so signing out hands it a logout flag and closes. The local reset covers the page until it closes.
  function signOut() {
    sessionStorage.removeItem(KEY_DRAFT);
    setSignedOut(true);
    location.assign(closeUrl(buildSignOutPayload(draft, graph)));
  }

  const editContact = (id: string, patch: Partial<ContactRow>) =>
    set(
      "contacts",
      draft.contacts.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    );
  const editCanned = (id: string, text: string) =>
    set(
      "canned",
      draft.canned.map((c) => (c.id === id ? { ...c, text } : c)),
    );

  function removeContact(row: ContactRow, index: number) {
    set(
      "contacts",
      draft.contacts.filter((c) => c.id !== row.id),
    );
    toast("Contact removed", {
      action: {
        label: "Undo",
        onClick: () =>
          setDraft((d) => ({
            ...d,
            contacts: insertAt(d.contacts, index, row),
          })),
      },
    });
  }
  function removeCanned(row: CannedRow, index: number) {
    set(
      "canned",
      draft.canned.filter((c) => c.id !== row.id),
    );
    toast("Message removed", {
      action: {
        label: "Undo",
        onClick: () =>
          setDraft((d) => ({ ...d, canned: insertAt(d.canned, index, row) })),
      },
    });
  }

  return (
    <Page
      bar={
        <div className="sticky bottom-0 -mx-4 mt-auto border-t border-border bg-background/90 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-bar backdrop-blur">
          {invalid && (
            <p role="alert" className="pb-2 text-sm text-danger">
              Finish or clear the marked contacts to save.
            </p>
          )}
          <Button
            className="w-full"
            disabled={!dirty || invalid}
            onClick={save}
          >
            {pending ? "Save to finish sign-in" : "Save"}
          </Button>
        </div>
      }
    >
      <StatusStrip
        signedIn={launch.authState === 1 && !signedOut}
        justSignedOut={signedOut}
        pending={pending}
        error={auth.error}
        lastAuthError={shownErrors.auth}
        lastSendError={shownErrors.send}
        onSignIn={auth.signIn}
        onSignOut={signOut}
      />

      <Section title="Contacts">
        <Card>
          <SortableList
            items={draft.contacts}
            onChange={(v) => set("contacts", v)}
          >
            {(c, grip) => {
              const index = draft.contacts.indexOf(c);
              return (
                <div className="border-b border-border px-2 py-2">
                  <div className="flex items-center gap-1">
                    {grip}
                    <EmojiPicker
                      value={c.emoji}
                      onChange={(emoji) => editContact(c.id, { emoji })}
                    />
                    <Input
                      aria-label="Name"
                      aria-invalid={!!errors[c.id] && !c.name.trim()}
                      className="min-w-0 flex-1 px-2"
                      placeholder="Name"
                      value={c.name}
                      onChange={(e) =>
                        editContact(c.id, { name: e.target.value })
                      }
                    />
                    <Input
                      aria-label="Phone"
                      aria-invalid={!!errors[c.id] && !c.phone.trim()}
                      type="tel"
                      className="w-[6.75rem] shrink-0 px-2"
                      placeholder="Phone"
                      value={c.phone}
                      onChange={(e) =>
                        editContact(c.id, { phone: e.target.value })
                      }
                    />
                    <Button
                      variant="ghost"
                      className={iconButton}
                      aria-label="Remove contact"
                      onClick={() => removeContact(c, index)}
                    >
                      <Trash2 className="size-5" aria-hidden />
                    </Button>
                  </div>
                  {errors[c.id] && (
                    <p role="alert" className="pt-1 pl-9 text-sm text-danger">
                      {errors[c.id]}
                    </p>
                  )}
                </div>
              );
            }}
          </SortableList>
          <Button
            variant="ghost"
            className="w-full rounded-none"
            onClick={() => set("contacts", [...draft.contacts, blankContact()])}
          >
            <Plus className="size-5" aria-hidden />
            Add contact
          </Button>
        </Card>
      </Section>

      <Section
        title="Canned messages"
        count={`${draft.canned.length} / ${MAX_CANNED}`}
      >
        <Card>
          <SortableList items={draft.canned} onChange={(v) => set("canned", v)}>
            {(m, grip) => (
              <div className="flex items-center gap-1 border-b border-border px-2 py-2">
                {grip}
                <Input
                  aria-label="Message"
                  className="min-w-0 flex-1 px-2"
                  placeholder="On my way"
                  maxLength={MAX_CANNED_LEN}
                  value={m.text}
                  onChange={(e) => editCanned(m.id, e.target.value)}
                />
                <Button
                  variant="ghost"
                  className={iconButton}
                  aria-label="Remove message"
                  onClick={() => removeCanned(m, draft.canned.indexOf(m))}
                >
                  <Trash2 className="size-5" aria-hidden />
                </Button>
              </div>
            )}
          </SortableList>
          <Button
            variant="ghost"
            className="w-full rounded-none"
            disabled={draft.canned.length >= MAX_CANNED}
            onClick={() =>
              set("canned", [...draft.canned, { id: uid(), text: "" }])
            }
          >
            <Plus className="size-5" aria-hidden />
            Add message
          </Button>
        </Card>
        <p className="px-5 pt-3 text-sm text-muted">
          Hold the middle button on a contact to pick one.
        </p>
      </Section>

      <Section title="Behavior">
        <Card>
          <Row label={<Label htmlFor="quit">Quit after sending</Label>}>
            <Switch
              id="quit"
              checked={draft.quitAfterSend}
              onCheckedChange={(v) => set("quitAfterSend", v)}
            />
          </Row>
          <Separator />
          <Row label={<Label htmlFor="lower">Send in all lowercase</Label>}>
            <Switch
              id="lower"
              checked={draft.allLowercase}
              onCheckedChange={(v) => set("allLowercase", v)}
            />
          </Row>
          <Separator />
          <Row label={<Label htmlFor="period">Remove trailing period</Label>}>
            <Switch
              id="period"
              checked={draft.removeTrailingPeriod}
              onCheckedChange={(v) => set("removeTrailingPeriod", v)}
            />
          </Row>
        </Card>
      </Section>

      <Section title="Setup">
        <Card>
          <Stack>
            <p className="text-sm">
              Install the{" "}
              <a
                className="font-semibold text-foreground underline underline-offset-2"
                target="_blank"
                rel="noopener noreferrer"
                href={SHORTCUT_URL}
              >
                Patch iOS Shortcut
              </a>
              .
            </p>
            <p className="text-sm text-muted">
              In the Shortcuts app, open Automations, create an Email
              automation, set the sender to your Outlook address and the subject
              to contain "Patch", and enable Run Immediately. Select the Patch
              Shortcut as the action.
            </p>
          </Stack>
        </Card>
      </Section>

      <details className="mt-6 overflow-hidden rounded-card bg-card shadow-card">
        <summary className="flex min-h-touch cursor-pointer items-center px-5 py-3 text-base font-medium">
          Advanced
        </summary>
        <Separator />
        <Stack>
          <Label htmlFor="email">Recipient email</Label>
          <Input
            id="email"
            type="email"
            placeholder="recipient@outlook.com"
            value={draft.targetEmail}
            onChange={(e) => set("targetEmail", e.target.value)}
          />
          <p className="text-sm text-muted">
            Messages go to this mailbox, where your iOS Shortcut picks them up.
          </p>
          <Label htmlFor="client">Custom Entra client ID</Label>
          <Input
            id="client"
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            placeholder="Optional. Empty uses the shared app."
            value={auth.clientInput}
            onChange={(e) => auth.setClientInput(e.target.value)}
          />
          <p className="text-sm text-muted">
            Redirect URI: <span className="break-all">{REDIRECT_URI}</span>.{" "}
            <a
              className="font-semibold text-foreground underline underline-offset-2"
              href={SETUP_URL}
            >
              Setup guide
            </a>
          </p>
        </Stack>
      </details>
      <Toaster theme={theme} />
    </Page>
  );
}
