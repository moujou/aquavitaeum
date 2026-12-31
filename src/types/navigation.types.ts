export type NavigableAppView =
  | 'welcome'
  | 'overview'
  | 'journal-landing'
  | 'journal-detail'
  | 'aroma-catalog'
  | 'profile';

export type AppView = 'loading' | NavigableAppView;

export type ReturnableAppView = Exclude<NavigableAppView, 'welcome' | 'profile'>;
