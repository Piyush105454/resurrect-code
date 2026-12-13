import { Braces, CodeXml, FileText, Folder, Hash, FileCode2 } from 'lucide-react';
export default function FileGlyph({ name, folder = false }: { name: string; folder?: boolean }) {
  if (folder) return <Folder color="#9c91ef" size={15} />;
  const ext = name.split('.').pop();
  if (ext === 'ts' || ext === 'js' || ext === 'py')
    return <b style={{ fontSize: 11, color: ext === 'js' ? '#ffd36b' : '#75b9ff' }}>{ext.toUpperCase()}</b>;
  if (ext === 'html') return <CodeXml color="#ff9376" size={16} />;
  if (ext === 'css') return <Hash color="#8acaff" size={15} />;
  if (ext === 'json') return <Braces color="#e9be70" size={15} />;
  return ext === 'md' ? <FileText size={15} color="#b8acff" /> : <FileCode2 size={15} />;
}
