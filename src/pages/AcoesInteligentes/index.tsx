import { useState } from 'react';
import { Zap } from 'lucide-react';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '../../components/ui/Tabs';
import Tab1 from './Tab1';
import Tab2 from './Tab2';

export default function AcoesInteligentes() {
  const [activeTab, setActiveTab] = useState('tab1');

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <Zap className="h-8 w-8 text-blue-600" />
            <h1 className="text-3xl font-bold text-gray-900">Ações Inteligentes</h1>
          </div>
          <p className="mt-2 text-gray-600">
            Automações e insights estratégicos para otimizar seu negócio
          </p>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="overflow-x-auto whitespace-nowrap">
          <TabsTrigger value="tab1">Reativação de Clientes</TabsTrigger>
          <TabsTrigger value="tab2">Serviços & Follow-ups</TabsTrigger>
        </TabsList>

        <TabsContent value="tab1" className="mt-6">
          <Tab1 />
        </TabsContent>

        <TabsContent value="tab2" className="mt-6">
          <Tab2 />
        </TabsContent>
      </Tabs>
    </div>
  );
}
