import { useEffect, useRef, useState } from 'react';
import { japaneseVoices, pickVoice, speechAvailable, voicesReady } from '../audio/speechEngine';
import { library } from '../content/library';
import { exportState, importState } from '../storage/persistence';
import { initialState } from '../storage/defaults';
import { actions, useAppState } from '../storage/store';
import type { SubtitleMode, ThemePreference } from '../types';

function Choice<T extends string | number>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div className="segmented" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button key={String(o.value)} type="button" role="radio" aria-checked={value === o.value} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Settings() {
  const state = useAppState();
  const { settings } = state;
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [message, setMessage] = useState<string>();
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    void voicesReady().then(() => setVoices(japaneseVoices()));
  }, []);

  const testVoice = () => {
    if (!speechAvailable()) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance('こんにちは。ゆっくり聞きましょう。');
    u.lang = 'ja-JP';
    const v = pickVoice(settings.voiceURI);
    if (v) u.voice = v;
    speechSynthesis.speak(u);
  };

  const download = () => {
    const blob = new Blob([exportState(state)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `kikitori-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const restore = async (file: File) => {
    try {
      actions.replaceState(importState(await file.text()));
      setMessage('Progress restored.');
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Could not read that file.');
    }
  };

  const reset = () => {
    if (confirm('Erase all progress on this device? This cannot be undone (export a backup first if unsure).')) {
      actions.replaceState(initialState());
      setMessage('Progress erased.');
    }
  };

  return (
    <div className="screen settings">
      <h1>Settings</h1>

      <section className="card">
        <h2>Daily goal</h2>
        <Choice
          label="Daily goal in minutes"
          value={settings.dailyGoalMinutes}
          options={[5, 10, 15, 20, 30].map((m) => ({ value: m, label: `${m} min` }))}
          onChange={(m) => actions.updateSettings({ dailyGoalMinutes: m })}
        />
        <h3>Rest days per week</h3>
        <p className="muted small">Days you can skip without ending your listening run.</p>
        <Choice
          label="Rest days per week"
          value={settings.restDaysPerWeek}
          options={[0, 1, 2, 3].map((d) => ({ value: d, label: String(d) }))}
          onChange={(d) => actions.updateSettings({ restDaysPerWeek: d })}
        />
      </section>

      <section className="card">
        <h2>Listening</h2>
        <h3>Subtitles</h3>
        <Choice<SubtitleMode>
          label="Subtitles"
          value={settings.subtitleMode}
          options={[
            { value: 'off', label: 'Off' },
            { value: 'full', label: 'Furigana' },
            { value: 'unknown-only', label: 'Furigana on new words' },
          ]}
          onChange={(m) => actions.updateSettings({ subtitleMode: m })}
        />
        <label className="toggle">
          <input
            type="checkbox"
            checked={settings.showTranslation}
            onChange={(e) => actions.updateSettings({ showTranslation: e.target.checked })}
          />
          Always show English translations
        </label>

        <h3>Voice</h3>
        {!speechAvailable() ? (
          <p className="notice">This browser can't speak. Try Safari on iPhone or Chrome on Android.</p>
        ) : voices.length === 0 ? (
          <p className="notice">
            No Japanese voice found. On Android, install "Japanese" in Settings → Text-to-speech (Google). On iPhone,
            Settings → Accessibility → Spoken Content → Voices → Japanese.
          </p>
        ) : (
          <div className="voice-row">
            <select
              value={settings.voiceURI ?? ''}
              onChange={(e) => actions.updateSettings({ voiceURI: e.target.value || undefined })}
              aria-label="Japanese voice"
            >
              <option value="">Best available ({pickVoice()?.name})</option>
              {voices.map((v) => (
                <option key={v.voiceURI} value={v.voiceURI}>
                  {v.name}
                </option>
              ))}
            </select>
            <button type="button" className="button secondary" onClick={testVoice}>
              Test
            </button>
          </div>
        )}
      </section>

      <section className="card">
        <h2>Appearance</h2>
        <Choice<ThemePreference>
          label="Theme"
          value={settings.theme}
          options={[
            { value: 'system', label: 'System' },
            { value: 'light', label: 'Light' },
            { value: 'dark', label: 'Dark' },
          ]}
          onChange={(t) => actions.updateSettings({ theme: t })}
        />
      </section>

      <section className="card">
        <h2>Your data</h2>
        <p className="muted small">
          Everything is stored only on this device. Phones can clear app storage after long breaks, so export a backup
          now and then.
        </p>
        <div className="button-row">
          <button type="button" className="button secondary" onClick={download}>
            Export backup
          </button>
          <button type="button" className="button secondary" onClick={() => fileRef.current?.click()}>
            Restore backup
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void restore(f);
              e.target.value = '';
            }}
          />
        </div>
        {message && <p className="notice">{message}</p>}
        <button type="button" className="link-button danger" onClick={reset}>
          Erase all progress
        </button>
      </section>

      {library.errors.length > 0 && (
        <section className="card">
          <h2>Content problems</h2>
          <p className="muted small">These clip files were skipped:</p>
          <ul className="errors">
            {library.errors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        </section>
      )}

      <p className="muted small about">
        Kikitori · {library.clips.length} clips in {library.stories.length} stories. Based on Krashen's comprehensible
        input: lots of listening you mostly understand, no pressure.
      </p>
    </div>
  );
}
