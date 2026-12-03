import { Icon, type IconName } from './components/Icon';
import { useRoute, useTheme, type Route } from './hooks';
import { Home } from './screens/Home';
import { Library } from './screens/Library';
import { Onboarding } from './screens/Onboarding';
import { Player } from './screens/Player';
import { Progress } from './screens/Progress';
import { Settings } from './screens/Settings';
import { Words } from './screens/Words';
import { useAppState } from './storage/store';

const TABS: { route: Route['name']; href: string; label: string; icon: IconName }[] = [
  { route: 'home', href: '#/', label: 'Home', icon: 'home' },
  { route: 'library', href: '#/library', label: 'Stories', icon: 'book' },
  { route: 'words', href: '#/words', label: 'Words', icon: 'words' },
  { route: 'progress', href: '#/progress', label: 'Progress', icon: 'chart' },
];

export function App() {
  const state = useAppState();
  const route = useRoute();
  useTheme(state.settings.theme);

  if (!state.onboarded) return <Onboarding />;

  if (route.name === 'player') return <Player key={route.clipId} clipId={route.clipId} autoplay={route.autoplay} />;

  return (
    <div className="app">
      {route.name === 'home' && <Home />}
      {route.name === 'library' && <Library />}
      {route.name === 'words' && <Words />}
      {route.name === 'progress' && <Progress />}
      {route.name === 'settings' && <Settings />}
      <nav className="tabbar" aria-label="Main">
        {TABS.map((t) => (
          <a key={t.route} href={t.href} className="tab" aria-current={route.name === t.route ? 'page' : undefined}>
            <Icon name={t.icon} />
            <span>{t.label}</span>
          </a>
        ))}
      </nav>
    </div>
  );
}
