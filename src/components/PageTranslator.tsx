'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { DICT, type UiLocale } from '@/lib/i18n';
import { useLocale } from './LocaleProvider';

const CACHE_PREFIX = 'nj_deepl_cache_v1_';
const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'CODE', 'PRE', 'SVG', 'TEXTAREA', 'INPUT']);
const MAX_LOCAL_CACHE = 800;

function readCache(locale: UiLocale): Record<string, string> {
  try {
    const raw = localStorage.getItem(CACHE_PREFIX + locale);
    return raw ? (JSON.parse(raw) as Record<string, string>) : {};
  } catch {
    return {};
  }
}

function writeCache(locale: UiLocale, cache: Record<string, string>) {
  try {
    const keys = Object.keys(cache);
    if (keys.length > MAX_LOCAL_CACHE) {
      const trimmed: Record<string, string> = {};
      for (const k of keys.slice(-MAX_LOCAL_CACHE)) trimmed[k] = cache[k];
      localStorage.setItem(CACHE_PREFIX + locale, JSON.stringify(trimmed));
      return;
    }
    localStorage.setItem(CACHE_PREFIX + locale, JSON.stringify(cache));
  } catch {
    /* localStorage quota exceeded or unavailable */
  }
}

function shouldSkipText(trimmed: string, dictValues: Set<string>): boolean {
  if (trimmed.length < 2) return true;
  if (dictValues.has(trimmed)) return true;
  if (/^[\d\s.,:%/+·•—–\-()€$£]+$/.test(trimmed)) return true;
  if (/^https?:\/\//i.test(trimmed)) return true;
  if (/^(Newsjacking|LinkedIn|Google|FR|EN|ES|IT|DE|PDF|RGPD|GDPR)$/i.test(trimmed)) return true;
  return false;
}

export function PageTranslator() {
  const { locale } = useLocale();
  const pathname = usePathname();
  const originalsRef = useRef<WeakMap<Text, string>>(new WeakMap());
  const placeholderOriginalsRef = useRef<WeakMap<Element, string>>(new WeakMap());

  useEffect(() => {
    const root = document.getElementById('contenu');
    if (!root) return;

    const originals = originalsRef.current;
    const phOriginals = placeholderOriginalsRef.current;

    if (locale === 'fr') {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      let node = walker.nextNode() as Text | null;
      while (node) {
        const orig = originals.get(node);
        if (orig !== undefined && node.nodeValue !== orig) {
          node.nodeValue = orig;
        }
        node = walker.nextNode() as Text | null;
      }
      root.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input[placeholder], textarea[placeholder]').forEach((el) => {
        const orig = phOriginals.get(el);
        if (orig !== undefined) el.placeholder = orig;
      });
      return;
    }

    let cancelled = false;
    let timer: number | undefined;
    const dictValues = new Set<string>(Object.values(DICT[locale]));

    async function runTranslation() {
      const targetRoot = document.getElementById('contenu');
      if (!targetRoot || cancelled) return;

      const cache = readCache(locale);
      const textTargets: Array<{ node: Text; orig: string; trimmed: string; lead: string; trail: string }> = [];
      const phTargets: Array<{ el: HTMLInputElement | HTMLTextAreaElement; orig: string }> = [];
      const missingSet = new Set<string>();

      const walker = document.createTreeWalker(targetRoot, NodeFilter.SHOW_TEXT);
      let node = walker.nextNode() as Text | null;
      while (node) {
        const parent = node.parentElement;
        if (
          parent &&
          !SKIP_TAGS.has(parent.tagName) &&
          !parent.closest('[data-no-translate], .lang-switcher')
        ) {
          const currentVal = node.nodeValue || '';
          const orig = originals.get(node) ?? currentVal;
          const trimmed = orig.trim();
          if (!shouldSkipText(trimmed, dictValues)) {
            if (!originals.has(node)) originals.set(node, orig);
            const lead = orig.slice(0, orig.indexOf(trimmed));
            const trail = orig.slice(orig.indexOf(trimmed) + trimmed.length);
            textTargets.push({ node, orig, trimmed, lead, trail });
            if (cache[trimmed] === undefined) missingSet.add(trimmed);
          }
        }
        node = walker.nextNode() as Text | null;
      }

      targetRoot.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input[placeholder], textarea[placeholder]').forEach((el) => {
        if (el.closest('[data-no-translate]')) return;
        const orig = phOriginals.get(el) ?? el.placeholder;
        const trimmed = orig.trim();
        if (!shouldSkipText(trimmed, dictValues)) {
          if (!phOriginals.has(el)) phOriginals.set(el, orig);
          phTargets.push({ el, orig: trimmed });
          if (cache[trimmed] === undefined) missingSet.add(trimmed);
        }
      });

      // Apply cached translations immediately (0ms)
      for (const item of textTargets) {
        const translated = cache[item.trimmed];
        if (translated !== undefined) {
          const nextVal = `${item.lead}${translated}${item.trail}`;
          if (item.node.nodeValue !== nextVal) item.node.nodeValue = nextVal;
        }
      }
      for (const item of phTargets) {
        const translated = cache[item.orig];
        if (translated !== undefined && item.el.placeholder !== translated) {
          item.el.placeholder = translated;
        }
      }

      const missing = Array.from(missingSet);
      if (missing.length === 0 || cancelled) return;

      // Batch in chunks of 50 to stay within API limits
      for (let i = 0; i < missing.length; i += 50) {
        if (cancelled) return;
        const chunk = missing.slice(i, i + 50);
        try {
          const res = await fetch('/api/translate', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ target: locale, texts: chunk }),
          });
          if (!res.ok) continue;
          const json = (await res.json()) as { translations?: string[] };
          const out = json.translations || [];
          for (let j = 0; j < chunk.length; j++) {
            if (out[j]) cache[chunk[j]] = out[j];
          }
        } catch {
          /* keep original text if network fails */
        }
      }

      if (cancelled) return;
      writeCache(locale, cache);

      for (const item of textTargets) {
        const translated = cache[item.trimmed];
        if (translated !== undefined) {
          const nextVal = `${item.lead}${translated}${item.trail}`;
          if (item.node.nodeValue !== nextVal) item.node.nodeValue = nextVal;
        }
      }
      for (const item of phTargets) {
        const translated = cache[item.orig];
        if (translated !== undefined && item.el.placeholder !== translated) {
          item.el.placeholder = translated;
        }
      }
    }

    const schedule = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        void runTranslation();
      }, 90);
    };

    void runTranslation();

    const observer = new MutationObserver(() => {
      schedule();
    });
    observer.observe(root, { childList: true, subtree: true });

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      observer.disconnect();
    };
  }, [locale, pathname]);

  return null;
}
