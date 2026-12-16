// Link, useNavigate et useLocation qui gardent la langue de l'adresse :
// les pages écrivent leurs chemins sans /en, il est ajouté (ou retiré) ici.
import { useCallback } from 'react';
import { Link as RouterLink, useLocation as useRouterLocation, useNavigate as useRouterNavigate } from 'react-router-dom';
import type { LinkProps } from 'react-router-dom';
import { useLanguage, localizedPath, stripLang } from './LanguageContext';

export function Link({ to, ...props }: LinkProps & { to: string }) {
  const { lang } = useLanguage();
  return <RouterLink to={localizedPath(to, lang)} {...props} />;
}

export function useNavigate() {
  const navigate = useRouterNavigate();
  const { lang } = useLanguage();
  return useCallback((to: string) => navigate(localizedPath(to, lang)), [navigate, lang]);
}

export function useLocation() {
  const location = useRouterLocation();
  return { ...location, pathname: stripLang(location.pathname) };
}
