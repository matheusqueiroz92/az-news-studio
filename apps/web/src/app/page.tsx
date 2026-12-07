import { AppShell } from '@/components/app-shell';
import { BrandTag } from '@/components/brand-tag';
import { Card, CardContent, CardHeader } from '@/components/ui/card';

export default function HomePage() {
  return (
    <AppShell title="Início">
      <Card>
        <CardHeader>
          <h2>
            <BrandTag>Painel</BrandTag>
          </h2>
        </CardHeader>
        <CardContent>
          <p>Painel interno da redação.</p>
        </CardContent>
      </Card>
    </AppShell>
  );
}
