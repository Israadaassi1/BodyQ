import React, { createContext, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

const THEME_KEY = 'bodyq_theme_mode';

const darkColors = {
  bg: '#0F0B1E',
  card: '#161230',
  cardSolid: '#161230',
  cardAlt: '#1A1432',
  glass: 'rgba(22,18,48,0.82)',
  sheet: '#18152A',
  border: '#1E1A35',
  borderMid: '#2D2850',
  borderHard: '#3D2F7A',
  inputBg: '#0E0C15',
  purple: '#7C5CFC',
  purpleLight: '#9D85F5',
  purpleDark: '#4A2FC8',
  lime: '#C8F135',
  limeDark: '#B8F566',
  accent: '#9D85F5',
  highlight: '#6F4BF2',
  text: '#FFFFFF',
  textSoft: '#F4F0FF',
  textMuted: '#E8E3FF',
  textSecondary: '#C8BFEE',
  sub: '#6B5F8A',
  subMid: '#8B82AD',
  subDark: '#4A4268',
  green: '#34C759',
  orange: '#FF9500',
  error: '#FF3B30',
  errorLight: '#FF6B6B',
  info: '#378ADD',
  protein: '#FF6B35',
  carbs: '#378ADD',
  fat: '#EF9F27',
  barBg: '#2D1F5E',
  chipBg: '#0F0B1E',
  gradient: ['#0F0B1E', '#1A1040'],
  gradientCard: ['#1A1432', '#161230'],
  msgYara: '#201C35',
  tabBar: '#0F0B1E',
  shadowCard: '#000000',
  blue: '#007AFF',
  blueLight: '#5AC8FA',
  bluePale: '#EBF5FF',
  blueBorder: '#B3D4FF',
};

const lightColors = {
  bg: '#F5F0FF',
  card: 'rgba(255,255,255,0.72)',
  cardSolid: '#FFFFFF',
  cardAlt: '#F5F0FF',
  glass: 'rgba(255,255,255,0.72)',
  sheet: '#F8F5FF',
  border: 'rgba(228,220,245,0.65)',
  borderMid: '#D4CBE8',
  borderHard: '#C8BDE5',
  inputBg: '#EFEAFC',
  purple: '#7C5CFC',
  purpleLight: '#9D85F5',
  purpleDark: '#5A3ED4',
  lime: '#4A7A0B',
  limeDark: '#3D6608',
  accent: '#6B4ED8',
  highlight: '#7C5CFC',
  text: '#1A1033',
  textSoft: '#2D2247',
  textMuted: '#3D3060',
  textSecondary: '#5A4D7A',
  sub: '#8578A6',
  subMid: '#6E6290',
  subDark: '#A99DC0',
  green: '#28A745',
  orange: '#D97706',
  error: '#DC2626',
  errorLight: '#EF4444',
  info: '#2563EB',
  protein: '#EA580C',
  carbs: '#2563EB',
  fat: '#D97706',
  barBg: '#E4DCF5',
  chipBg: '#F0EAFC',
  gradient: ['#F5F0FF', '#E8DFFA'],
  gradientCard: ['#FFFFFF', '#F5F0FF'],
  msgYara: '#F0ECFA',
  tabBar: '#FFFFFF',
  shadowCard: 'rgba(124,92,252,0.10)',
  blue: '#0066DD',
  blueLight: '#3399FF',
  bluePale: '#EBF0FF',
  blueBorder: '#B3CAFF',
};

const ThemeContext = createContext();

export function ThemeProvider({ children }) {
  const [isDark, setIsDark] = useState(true);

  useEffect(() => {
    AsyncStorage.getItem(THEME_KEY).then((val) => {
      if (val === 'light') setIsDark(false);
    });
  }, []);

  const toggleTheme = () => {
    const next = !isDark;
    setIsDark(next);
    AsyncStorage.setItem(THEME_KEY, next ? 'dark' : 'light');
  };

  const colors = isDark ? darkColors : lightColors;

  return (
    <ThemeContext.Provider value={{ isDark, toggleTheme, colors }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
