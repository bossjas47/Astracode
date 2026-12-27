import { memo } from 'react';
import { Linking } from 'react-native';
import { EnrichedMarkdownText } from 'react-native-enriched-markdown';
import { imageSource } from '@/core/images';
import { session } from './session';
import { useTheme } from './theme';

const image = ({ url }: { url: string }) => imageSource(url, session.token);
const open = ({ url }: { url: string }) => { if (/^https?:\/\//i.test(url)) Linking.openURL(url).catch(() => {}); };

const look = ({ url, altText }: { url: string; altText?: string }) => { const { openPicture } = require('./chat/Picture') as typeof import('./chat/Picture'); openPicture(url, altText ?? ''); };

/** ข้อความหนึ่งช่วง · live = ช่วงท้ายที่ยังไหลเข้ามา */
export const Markdown = memo(function Markdown({ text, live = false }: { text: string; live?: boolean }) {
  const { md } = useTheme();
  return <EnrichedMarkdownText markdown={text} flavor="github" markdownStyle={md} streamingAnimation={live} onLinkPress={open} resolveImageSource={image} onImagePress={look} />;
});
