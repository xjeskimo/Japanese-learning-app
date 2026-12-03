import { useCallback, useEffect, useRef, useState } from 'react';
import { createEngine, type AudioEngine, type PlaybackEvent } from '../audio';
import { unlockSpeech, voicesReady } from '../audio/speechEngine';
import { Icon } from '../components/Icon';
import { Scene } from '../components/Scene';
import { Subtitles } from '../components/Subtitles';
import { WordSheet } from '../components/WordSheet';
import { getClip, getStory } from '../content/library';
import { navigate, useRanking } from '../hooks';
import { isCountable, wordIdOf } from '../logic/words';
import { actions, useAppState } from '../storage/store';
import type { Feedback, SubtitleMode, Token } from '../types';

const NEXT_MODE: Record<SubtitleMode, SubtitleMode> = { off: 'full', full: 'unknown-only', 'unknown-only': 'off' };
const MODE_LABEL: Record<SubtitleMode, string> = { off: 'Subs off', full: 'Furigana', 'unknown-only': 'Furigana: new' };
const FLUSH_EVERY_MS = 5000;

export function Player({ clipId, autoplay }: { clipId: string; autoplay: boolean }) {
  const clip = getClip(clipId);
  const { settings, words } = useAppState();

  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [ended, setEnded] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>();
  const [sheet, setSheet] = useState<{ token: Token; resume: boolean }>();
  const [revealed, setRevealed] = useState<Set<number>>(new Set());
  const [peek, setPeek] = useState(false);
  const [error, setError] = useState<string>();

  const engineRef = useRef<AudioEngine | null>(null);
  const sessionRef = useRef<string>('');
  const playingSinceRef = useRef<number | null>(null);
  const indexRef = useRef(0);
  indexRef.current = index;

  /** Moves accumulated playback time into the store. */
  const flush = useCallback((stillPlaying: boolean) => {
    const since = playingSinceRef.current;
    if (since === null) return;
    const now = Date.now();
    actions.addListening(sessionRef.current, now - since);
    playingSinceRef.current = stillPlaying ? now : null;
  }, []);

  // One listening session per visit; empty ones are discarded on the way out.
  useEffect(() => {
    if (!clip) return;
    sessionRef.current = actions.startSession(clip.id);
    return () => {
      flush(false);
      actions.discardEmptySession(sessionRef.current);
    };
  }, [clip, flush]);

  // Audio engine.
  useEffect(() => {
    if (!clip) return;
    const engine = createEngine(clip, { voiceURI: settings.voiceURI, rate: settings.playbackRate });
    engineRef.current = engine;
    const off = engine.subscribe((e: PlaybackEvent) => {
      switch (e.type) {
        case 'sentence':
          setIndex(e.index);
          break;
        case 'playing':
          if (e.playing) {
            playingSinceRef.current ??= Date.now();
            setError(undefined);
          } else flush(false);
          setPlaying(e.playing);
          break;
        case 'ended':
          setEnded(true);
          actions.finishSession(sessionRef.current, clip);
          break;
        case 'error':
          setError(e.message);
          break;
      }
    });
    return () => {
      off();
      engine.dispose();
      engineRef.current = null;
    };
    // The rate is applied separately (below) so changing speed doesn't rebuild the engine.
  }, [clip, settings.voiceURI, flush]);

  useEffect(() => engineRef.current?.setRate(settings.playbackRate), [settings.playbackRate]);

  // Save listening time regularly while playing.
  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => flush(true), FLUSH_EVERY_MS);
    return () => clearInterval(id);
  }, [playing, flush]);

  // "Continue" from Home starts playback immediately.
  useEffect(() => {
    if (!autoplay || !clip) return;
    history.replaceState(null, '', `#/play/${encodeURIComponent(clip.id)}`);
    let cancelled = false;
    void voicesReady().then(() => !cancelled && engineRef.current?.play(0));
    return () => {
      cancelled = true;
    };
  }, [autoplay, clip]);

  const ranking = useRanking();

  if (!clip) {
    return (
      <div className="screen">
        <p>That clip doesn't exist (any more).</p>
        <a className="button" href="#/">
          Home
        </a>
      </div>
    );
  }

  const story = getStory(clip.storyId);
  const sentence = clip.sentences[index];
  const next = ranking.find((r) => r.clip.id !== clip.id) ?? ranking[0];

  const togglePlay = () => {
    unlockSpeech();
    const engine = engineRef.current;
    if (!engine) return;
    if (playing) engine.pause();
    else if (ended) listenAgain();
    else engine.play(index);
  };

  const replaySentence = () => {
    unlockSpeech();
    engineRef.current?.play(ended ? clip.sentences.length - 1 : index);
    if (ended) setEnded(false);
  };

  const listenAgain = () => {
    unlockSpeech();
    flush(false);
    actions.discardEmptySession(sessionRef.current);
    sessionRef.current = actions.startSession(clip.id);
    setEnded(false);
    setFeedback(undefined);
    setIndex(0);
    engineRef.current?.play(0);
  };

  const tapToken = (token: Token) => {
    const resume = playing;
    if (playing) engineRef.current?.pause();
    if (isCountable(token)) actions.tapWord(sessionRef.current, wordIdOf(token));
    setSheet({ token, resume });
  };

  const closeSheet = () => {
    if (sheet?.resume) engineRef.current?.play(indexRef.current);
    setSheet(undefined);
  };

  const giveFeedback = (f: Feedback) => {
    setFeedback(f);
    actions.giveFeedback(sessionRef.current, f);
  };

  const goNext = () => {
    if (!next) return;
    unlockSpeech();
    navigate({ name: 'player', clipId: next.clip.id, autoplay: true });
  };

  return (
    <div className="player">
      <header className="player-header">
        <a className="icon-button" href="#/" aria-label="Back to home">
          <Icon name="back" />
        </a>
        <div className="player-title">
          <div className="player-story">
            {story?.titleEn} · Episode {clip.episode}
          </div>
          <div className="player-clip">
            <span lang="ja">{clip.title}</span> <span className="muted">{clip.titleEn}</span>
          </div>
        </div>
      </header>

      <Scene scene={clip.scene} visual={sentence?.visual} />

      <div className="player-progress" aria-label={`Sentence ${index + 1} of ${clip.sentences.length}`}>
        {clip.sentences.map((_, i) => (
          <span key={i} className={i < index || ended ? 'done' : i === index ? 'now' : ''} />
        ))}
      </div>

      {error && <p className="notice">{error} Check Settings → Voice.</p>}

      <main className={`player-body${ended ? ' ended' : ''}`}>
        {settings.subtitleMode === 'off' && (
          <div className="subs-off">
            <p>Subtitles are off. Just listen 🎧</p>
            <button type="button" className="link-button" onClick={() => setPeek((p) => !p)}>
              {peek ? 'Hide this sentence' : 'Peek at this sentence'}
            </button>
          </div>
        )}
        <Subtitles
          sentences={clip.sentences}
          current={index}
          mode={settings.subtitleMode}
          words={words}
          showAllTranslations={settings.showTranslation}
          revealed={revealed}
          peek={peek}
          onToggleTranslation={(i) =>
            setRevealed((r) => {
              const n = new Set(r);
              if (n.has(i)) n.delete(i);
              else n.add(i);
              return n;
            })
          }
          onTapToken={tapToken}
        />
      </main>

      {ended ? (
        <section className="end-panel" aria-live="polite">
          {!feedback ? (
            <>
              <h2>How was that?</h2>
              <div className="feedback-buttons">
                <button type="button" className="button big" onClick={() => giveFeedback('got-it')}>
                  🙂 Got it
                </button>
                <button type="button" className="button big secondary" onClick={() => giveFeedback('lost-me')}>
                  😵‍💫 Lost me
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="end-message">
                {feedback === 'got-it'
                  ? 'Nice. The next clip can stretch a little further.'
                  : "That's fine. Hearing it again is great input, and the next pick will be gentler."}
              </p>
              <div className="feedback-buttons">
                {feedback === 'lost-me' && (
                  <button type="button" className="button big" onClick={listenAgain}>
                    <Icon name="replay" /> Listen again
                  </button>
                )}
                {next && (
                  <button
                    type="button"
                    className={`button big ${feedback === 'lost-me' ? 'secondary' : ''}`}
                    onClick={goNext}
                  >
                    Next: <span lang="ja">{next.clip.title}</span> <Icon name="next" />
                  </button>
                )}
                {feedback === 'got-it' && (
                  <button type="button" className="button secondary" onClick={listenAgain}>
                    <Icon name="replay" size={20} /> Listen again
                  </button>
                )}
              </div>
            </>
          )}
        </section>
      ) : (
        <nav className="controls" aria-label="Playback controls">
          <button
            type="button"
            className="control-small"
            onClick={() => actions.updateSettings({ playbackRate: settings.playbackRate === 1 ? 0.75 : 1 })}
            aria-label={`Playback speed ${settings.playbackRate}x`}
          >
            {settings.playbackRate === 1 ? '1×' : '0.75×'}
          </button>
          <button type="button" className="control-small" onClick={replaySentence} aria-label="Replay sentence">
            <Icon name="replay" />
          </button>
          <button type="button" className="control-play" onClick={togglePlay} aria-label={playing ? 'Pause' : 'Play'}>
            <Icon name={playing ? 'pause' : 'play'} size={40} />
          </button>
          <button
            type="button"
            className="control-small"
            onClick={() => {
              actions.updateSettings({ subtitleMode: NEXT_MODE[settings.subtitleMode] });
              setPeek(false);
            }}
            aria-label={`Subtitles: ${MODE_LABEL[settings.subtitleMode]}`}
          >
            <span className="control-label">{MODE_LABEL[settings.subtitleMode]}</span>
          </button>
          <button
            type="button"
            className={`control-small${settings.showTranslation ? ' active' : ''}`}
            onClick={() => actions.updateSettings({ showTranslation: !settings.showTranslation })}
            aria-pressed={settings.showTranslation}
            aria-label="Show all English translations"
          >
            EN
          </button>
        </nav>
      )}

      {sheet && (
        <WordSheet
          token={sheet.token}
          word={words[wordIdOf(sheet.token)]}
          onClose={closeSheet}
          onMarkKnown={() => {
            actions.setWordStatus(wordIdOf(sheet.token), 'known');
            closeSheet();
          }}
        />
      )}
    </div>
  );
}
