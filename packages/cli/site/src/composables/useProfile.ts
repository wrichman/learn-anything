import { ref } from 'vue';

export type ProfileKind = 'resume' | 'linkedin' | 'avatar';

export interface ProfileFile {
  kind: ProfileKind;
  name: string;
  size: number;
  updated: string;
}

export const PROFILE_ACCEPT = '.pdf,.docx,.txt,.md';
const MAX_BYTES = 10 * 1024 * 1024;

const files = ref<ProfileFile[]>([]);
const linkedinUrl = ref<string | null>(null);
const name = ref<string | null>(null);
const email = ref<string | null>(null);
const error = ref<string | null>(null);
const busy = ref<ProfileKind | null>(null);

/** Writes need this header; the local server rejects writes without it. */
const WRITE_HEADERS = { 'X-Learn-Anything': '1' };

async function readFiles(res: Response): Promise<void> {
  const body = (await res.json().catch(() => ({}))) as {
    files?: ProfileFile[];
    linkedinUrl?: string | null;
    name?: string | null;
    email?: string | null;
    error?: string;
  };
  if (!res.ok) throw new Error(body.error || `Request failed (${res.status})`);
  files.value = body.files ?? [];
  linkedinUrl.value = body.linkedinUrl ?? null;
  name.value = body.name ?? null;
  email.value = body.email ?? null;
}

async function refresh(): Promise<void> {
  try {
    await readFiles(await fetch('/api/profile'));
  } catch {
    files.value = [];
  }
}

function extOf(name: string): string {
  const i = name.lastIndexOf('.');
  return i >= 0 ? name.slice(i).toLowerCase() : '';
}

export const AVATAR_ACCEPT = '.png,.jpg,.jpeg,.webp';

async function upload(kind: ProfileKind, body: Blob, ext: string): Promise<boolean> {
  error.value = null;
  if (
    kind === 'avatar'
      ? !AVATAR_ACCEPT.split(',').includes(ext)
      : !PROFILE_ACCEPT.split(',').includes(ext)
  ) {
    error.value = 'Use a PDF, Word (.docx), .txt or .md file.';
    return false;
  }
  if (body.size > MAX_BYTES) {
    error.value = 'That file is larger than 10 MB.';
    return false;
  }
  busy.value = kind;
  try {
    const qs = new URLSearchParams({ kind, ext });
    await readFiles(
      await fetch(`/api/profile?${qs}`, { method: 'POST', headers: WRITE_HEADERS, body }),
    );
    return true;
  } catch (e) {
    error.value = e instanceof Error ? e.message : 'Upload failed.';
    return false;
  } finally {
    busy.value = null;
  }
}

/** Resume and LinkedIn files for /learn:match, stored in .learn/profile/ on this computer. */
export function useProfile() {
  return {
    files,
    linkedinUrl,
    name,
    email,
    error,
    busy,
    refresh,
    uploadFile: (kind: ProfileKind, file: File) => upload(kind, file, extOf(file.name)),
    uploadText: (kind: ProfileKind, text: string) =>
      upload(kind, new Blob([text], { type: 'text/plain' }), '.txt'),
    /** Save (or clear, with null) the LinkedIn profile link. */
    async saveLinkedinUrl(url: string | null): Promise<boolean> {
      error.value = null;
      busy.value = 'linkedin';
      try {
        await readFiles(
          await fetch('/api/profile/meta', {
            method: 'PUT',
            headers: { ...WRITE_HEADERS, 'Content-Type': 'application/json' },
            body: JSON.stringify({ linkedinUrl: url }),
          }),
        );
        return true;
      } catch (e) {
        error.value = e instanceof Error ? e.message : 'Could not save the link.';
        return false;
      } finally {
        busy.value = null;
      }
    },
    /** Save the name and email shown on the sidebar account card. */
    async saveAccount(account: { name: string; email: string }): Promise<boolean> {
      error.value = null;
      try {
        await readFiles(
          await fetch('/api/profile/meta', {
            method: 'PUT',
            headers: { ...WRITE_HEADERS, 'Content-Type': 'application/json' },
            body: JSON.stringify(account),
          }),
        );
        return true;
      } catch (e) {
        error.value = e instanceof Error ? e.message : 'Could not save.';
        return false;
      }
    },
    async remove(kind: ProfileKind): Promise<void> {
      error.value = null;
      busy.value = kind;
      try {
        await readFiles(
          await fetch(`/api/profile?kind=${kind}`, { method: 'DELETE', headers: WRITE_HEADERS }),
        );
      } catch (e) {
        error.value = e instanceof Error ? e.message : 'Could not remove the file.';
      } finally {
        busy.value = null;
      }
    },
  };
}
