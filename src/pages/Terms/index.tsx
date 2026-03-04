import React, { useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { ArrowLeft, FileText, Shield } from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { Footer } from '../../components/Layout/Footer'

export const Terms: React.FC = () => {
  const navigate = useNavigate()
  const location = useLocation()

  useEffect(() => {
    if (location.hash) {
      const element = document.querySelector(location.hash)
      if (element) {
        element.scrollIntoView({ behavior: 'smooth' })
      }
    } else {
      window.scrollTo(0, 0)
    }
  }, [location])

  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="bg-white shadow-sm border-b border-gray-200 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center space-x-2">
              <img
                src="/icons/Kllino_logo_oficial.png"
                alt="Kllino Logo"
                className="h-8 w-8"
              />
              <span className="text-2xl font-bold text-gray-900">Kllino</span>
            </div>
            <Button
              variant="outline"
              onClick={() => navigate('/')}
              className="flex items-center gap-2"
            >
              <ArrowLeft className="h-4 w-4" />
              Voltar ao Início
            </Button>
          </div>
        </div>
      </nav>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="bg-white rounded-lg shadow-sm p-8">
          <div className="text-center mb-12">
            <h1 className="text-4xl font-bold text-gray-900 mb-4">
              Termos de Uso e Política de Privacidade
            </h1>
            <p className="text-gray-600">
              Versão 1.0 - Atualizado em 31 de Dezembro de 2025
            </p>
          </div>

          <div className="flex flex-col md:flex-row gap-4 mb-8">
            <a
              href="#termos"
              className="flex items-center justify-center gap-2 px-6 py-3 bg-blue-50 text-blue-700 rounded-lg hover:bg-blue-100 transition-colors"
            >
              <FileText className="h-5 w-5" />
              <span className="font-semibold">Termos de Uso</span>
            </a>
            <a
              href="#privacidade"
              className="flex items-center justify-center gap-2 px-6 py-3 bg-green-50 text-green-700 rounded-lg hover:bg-green-100 transition-colors"
            >
              <Shield className="h-5 w-5" />
              <span className="font-semibold">Política de Privacidade</span>
            </a>
          </div>

          <section id="termos" className="mb-16 scroll-mt-20">
            <div className="border-l-4 border-blue-500 pl-6 mb-8">
              <h2 className="text-3xl font-bold text-gray-900 mb-2">
                Termos de Uso
              </h2>
              <p className="text-gray-600">
                Leia atentamente os termos de uso do Kllino
              </p>
            </div>

            <div className="prose max-w-none">
              <div className="mb-8">
                <h3 className="text-xl font-semibold text-gray-900 mb-4">1. Aceitação dos Termos</h3>
                <p className="text-gray-700 mb-4">
                  Ao acessar e utilizar o Kllino ("Sistema", "Plataforma" ou "Serviço"), você concorda com os termos e condições aqui estabelecidos. Caso não concorde com algum dos termos, não utilize o serviço.
                </p>
                <p className="text-gray-700">
                  O Kllino é operado por <strong>Kllino Ltda</strong>, empresa legalmente constituída no Brasil, oferecendo soluções de gestão profissional para salões de beleza e estabelecimentos similares.
                </p>
              </div>

              <div className="mb-8">
                <h3 className="text-xl font-semibold text-gray-900 mb-4">2. Descrição do Serviço</h3>
                <p className="text-gray-700 mb-4">
                  O Kllino é uma plataforma de gestão que oferece as seguintes funcionalidades:
                </p>
                <ul className="list-disc list-inside text-gray-700 space-y-2 ml-4">
                  <li>Sistema de agendamentos com calendário inteligente</li>
                  <li>Gestão completa de clientes e histórico de atendimentos</li>
                  <li>Controle de estoque e produtos com sistema FIFO</li>
                  <li>Gestão de equipe e comissões</li>
                  <li>Relatórios financeiros e dashboards</li>
                  <li>Portal de agendamento online para clientes</li>
                  <li>Portal exclusivo para profissionais da equipe</li>
                  <li>Controle de receitas, despesas e custos fixos</li>
                </ul>
              </div>

              <div className="mb-8">
                <h3 className="text-xl font-semibold text-gray-900 mb-4">3. Cadastro e Conta de Usuário</h3>
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-4">
                  <p className="text-blue-900 font-semibold mb-2">Responsabilidades do Usuário:</p>
                  <ul className="list-disc list-inside text-blue-800 space-y-1 ml-2">
                    <li>Fornecer informações verdadeiras e atualizadas</li>
                    <li>Manter a confidencialidade de suas credenciais de acesso</li>
                    <li>Notificar imediatamente sobre uso não autorizado da conta</li>
                    <li>Não compartilhar sua conta com terceiros</li>
                  </ul>
                </div>
                <p className="text-gray-700">
                  O usuário é responsável por todas as atividades realizadas em sua conta. A Kllino não se responsabiliza por perdas ou danos decorrentes do uso indevido das credenciais de acesso.
                </p>
              </div>

              <div className="mb-8">
                <h3 className="text-xl font-semibold text-gray-900 mb-4">4. Período de Teste Gratuito</h3>
                <p className="text-gray-700 mb-4">
                  A Kllino oferece um período de teste gratuito de <strong>7 dias</strong> para novos usuários:
                </p>
                <ul className="list-disc list-inside text-gray-700 space-y-2 ml-4">
                  <li>Não é necessário cartão de crédito para iniciar o teste</li>
                  <li>Acesso completo a todas as funcionalidades durante o período de teste</li>
                  <li>Ao final do período, o usuário pode optar por assinar o serviço ou a conta será desativada</li>
                  <li>Os dados serão mantidos por um período de 30 dias após o término do teste</li>
                </ul>
              </div>

              <div className="mb-8">
                <h3 className="text-xl font-semibold text-gray-900 mb-4">5. Assinatura e Pagamento</h3>
                <p className="text-gray-700 mb-4">
                  Após o período de teste, o acesso ao Sistema requer assinatura paga:
                </p>
                <ul className="list-disc list-inside text-gray-700 space-y-2 ml-4">
                  <li>Planos mensais ou anuais disponíveis</li>
                  <li>Pagamento processado através da plataforma Stripe</li>
                  <li>Renovação automática ao final de cada ciclo de cobrança</li>
                  <li>Valores e planos podem ser alterados mediante notificação prévia de 30 dias</li>
                  <li>Não há reembolso proporcional em caso de cancelamento</li>
                </ul>
              </div>

              <div className="mb-8">
                <h3 className="text-xl font-semibold text-gray-900 mb-4">6. Cancelamento</h3>
                <p className="text-gray-700 mb-4">
                  O usuário pode cancelar sua assinatura a qualquer momento:
                </p>
                <ul className="list-disc list-inside text-gray-700 space-y-2 ml-4">
                  <li>O cancelamento deve ser feito através das configurações da conta</li>
                  <li>O acesso continuará até o final do período já pago</li>
                  <li>Após o cancelamento, os dados serão mantidos por 90 dias para possível reativação</li>
                  <li>Não haverá cobrança de taxas de cancelamento</li>
                </ul>
              </div>

              <div className="mb-8">
                <h3 className="text-xl font-semibold text-gray-900 mb-4">7. Uso Aceitável</h3>
                <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-4">
                  <p className="text-red-900 font-semibold mb-2">É expressamente proibido:</p>
                  <ul className="list-disc list-inside text-red-800 space-y-1 ml-2">
                    <li>Utilizar o Sistema para fins ilegais ou não autorizados</li>
                    <li>Tentar acessar áreas restritas ou dados de outros usuários</li>
                    <li>Enviar vírus, malware ou qualquer código malicioso</li>
                    <li>Fazer engenharia reversa ou cópia do Sistema</li>
                    <li>Utilizar o Sistema de forma que possa sobrecarregar ou danificar a infraestrutura</li>
                    <li>Revender ou redistribuir o acesso ao Sistema sem autorização</li>
                  </ul>
                </div>
              </div>

              <div className="mb-8">
                <h3 className="text-xl font-semibold text-gray-900 mb-4">8. Propriedade Intelectual</h3>
                <p className="text-gray-700 mb-4">
                  Todo o conteúdo do Sistema, incluindo mas não limitado a código-fonte, design, logotipos, textos e funcionalidades, é de propriedade exclusiva da Kllino Ltda e está protegido por leis de propriedade intelectual.
                </p>
                <p className="text-gray-700">
                  O usuário mantém a propriedade sobre os dados que insere no Sistema. A Kllino não reivindica direitos sobre o conteúdo fornecido pelo usuário.
                </p>
              </div>

              <div className="mb-8">
                <h3 className="text-xl font-semibold text-gray-900 mb-4">9. Limitação de Responsabilidade</h3>
                <p className="text-gray-700 mb-4">
                  O Sistema é fornecido "como está" e "conforme disponível". A Kllino não garante que o serviço será ininterrupto ou livre de erros, mas se compromete a:
                </p>
                <ul className="list-disc list-inside text-gray-700 space-y-2 ml-4">
                  <li>Manter disponibilidade mínima de 99% ao mês</li>
                  <li>Realizar backups diários dos dados</li>
                  <li>Notificar sobre manutenções programadas com 24 horas de antecedência</li>
                  <li>Fornecer suporte técnico durante o horário comercial</li>
                </ul>
                <p className="text-gray-700 mt-4">
                  A Kllino não se responsabiliza por danos indiretos, incidentais ou consequenciais decorrentes do uso ou impossibilidade de uso do Sistema.
                </p>
              </div>

              <div className="mb-8">
                <h3 className="text-xl font-semibold text-gray-900 mb-4">10. Modificações dos Termos</h3>
                <p className="text-gray-700">
                  A Kllino reserva-se o direito de modificar estes Termos de Uso a qualquer momento. Alterações significativas serão notificadas por email com 30 dias de antecedência. O uso continuado do Sistema após as alterações constitui aceitação dos novos termos.
                </p>
              </div>

              <div className="mb-8">
                <h3 className="text-xl font-semibold text-gray-900 mb-4">11. Lei Aplicável e Foro</h3>
                <p className="text-gray-700">
                  Estes Termos de Uso são regidos pelas leis da República Federativa do Brasil. Fica eleito o Foro da Comarca de Sorriso, Estado de Mato Grosso, para dirimir quaisquer controvérsias decorrentes deste instrumento.
                </p>
              </div>

              <div className="mb-8">
                <h3 className="text-xl font-semibold text-gray-900 mb-4">12. Contato</h3>
                <p className="text-gray-700">
                  Para questões relacionadas a estes Termos de Uso, entre em contato através do email: <a href="mailto:contato@kllino.com" className="text-blue-600 hover:underline">contato@kllino.com</a>
                </p>
              </div>
            </div>
          </section>

          <section id="privacidade" className="mb-8 scroll-mt-20">
            <div className="border-l-4 border-green-500 pl-6 mb-8">
              <h2 className="text-3xl font-bold text-gray-900 mb-2">
                Política de Privacidade
              </h2>
              <p className="text-gray-600">
                Como coletamos, usamos e protegemos seus dados
              </p>
            </div>

            <div className="prose max-w-none">
              <div className="mb-8">
                <h3 className="text-xl font-semibold text-gray-900 mb-4">1. Introdução</h3>
                <p className="text-gray-700 mb-4">
                  A Kllino Ltda ("Kllino", "nós" ou "nosso") está comprometida com a proteção da privacidade dos dados pessoais de seus usuários. Esta Política de Privacidade descreve como coletamos, usamos, armazenamos e protegemos suas informações em conformidade com a Lei Geral de Proteção de Dados (LGPD - Lei nº 13.709/2018).
                </p>
                <p className="text-gray-700">
                  Ao utilizar o Kllino, você concorda com as práticas descritas nesta política.
                </p>
              </div>

              <div className="mb-8">
                <h3 className="text-xl font-semibold text-gray-900 mb-4">2. Dados Coletados</h3>
                <p className="text-gray-700 mb-4">
                  Coletamos diferentes tipos de dados para fornecer e melhorar nosso serviço:
                </p>

                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-4">
                  <p className="text-blue-900 font-semibold mb-2">2.1 Dados fornecidos por você:</p>
                  <ul className="list-disc list-inside text-blue-800 space-y-1 ml-2">
                    <li>Nome completo e email (para criação de conta)</li>
                    <li>Nome do estabelecimento e telefone</li>
                    <li>Dados de clientes (nome, telefone, histórico de atendimentos)</li>
                    <li>Dados de equipe (nome, telefone, comissões)</li>
                    <li>Informações de produtos e serviços</li>
                    <li>Dados financeiros (receitas, despesas, vendas)</li>
                  </ul>
                </div>

                <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-4">
                  <p className="text-green-900 font-semibold mb-2">2.2 Dados coletados automaticamente:</p>
                  <ul className="list-disc list-inside text-green-800 space-y-1 ml-2">
                    <li>Endereço IP e localização aproximada</li>
                    <li>Tipo de navegador e dispositivo</li>
                    <li>Páginas visitadas e ações realizadas no Sistema</li>
                    <li>Data e hora de acesso</li>
                    <li>Cookies e tecnologias similares</li>
                  </ul>
                </div>

                <div className="bg-orange-50 border border-orange-200 rounded-lg p-4">
                  <p className="text-orange-900 font-semibold mb-2">2.3 Dados de pagamento:</p>
                  <p className="text-orange-800">
                    Processados exclusivamente pela plataforma Stripe. A Kllino não armazena dados completos de cartão de crédito em seus servidores.
                  </p>
                </div>
              </div>

              <div className="mb-8">
                <h3 className="text-xl font-semibold text-gray-900 mb-4">3. Finalidade do Tratamento</h3>
                <p className="text-gray-700 mb-4">
                  Utilizamos seus dados para as seguintes finalidades:
                </p>
                <ul className="list-disc list-inside text-gray-700 space-y-2 ml-4">
                  <li>Fornecer e manter o funcionamento do Sistema</li>
                  <li>Processar agendamentos, vendas e transações financeiras</li>
                  <li>Gerenciar sua conta e assinatura</li>
                  <li>Enviar notificações importantes sobre o serviço</li>
                  <li>Oferecer suporte técnico e atendimento ao cliente</li>
                  <li>Melhorar e desenvolver novas funcionalidades</li>
                  <li>Prevenir fraudes e garantir a segurança do Sistema</li>
                  <li>Cumprir obrigações legais e regulatórias</li>
                  <li>Enviar comunicações de marketing (com seu consentimento)</li>
                </ul>
              </div>

              <div className="mb-8">
                <h3 className="text-xl font-semibold text-gray-900 mb-4">4. Base Legal</h3>
                <p className="text-gray-700 mb-4">
                  O tratamento de dados pessoais é realizado com base em:
                </p>
                <ul className="list-disc list-inside text-gray-700 space-y-2 ml-4">
                  <li><strong>Execução de contrato:</strong> Para fornecer o serviço contratado</li>
                  <li><strong>Consentimento:</strong> Para comunicações de marketing e cookies não essenciais</li>
                  <li><strong>Legítimo interesse:</strong> Para melhorias do Sistema e prevenção de fraudes</li>
                  <li><strong>Obrigação legal:</strong> Para cumprimento de requisitos legais e fiscais</li>
                </ul>
              </div>

              <div className="mb-8">
                <h3 className="text-xl font-semibold text-gray-900 mb-4">5. Compartilhamento de Dados</h3>
                <p className="text-gray-700 mb-4">
                  Seus dados podem ser compartilhados com:
                </p>
                <div className="space-y-4">
                  <div className="border-l-4 border-blue-400 pl-4">
                    <p className="font-semibold text-gray-900">Prestadores de serviço:</p>
                    <p className="text-gray-700">Supabase (banco de dados), Stripe (pagamentos), Netlify (hospedagem)</p>
                  </div>
                  <div className="border-l-4 border-green-400 pl-4">
                    <p className="font-semibold text-gray-900">Autoridades competentes:</p>
                    <p className="text-gray-700">Quando exigido por lei ou ordem judicial</p>
                  </div>
                  <div className="border-l-4 border-orange-400 pl-4">
                    <p className="font-semibold text-gray-900">Sucessores comerciais:</p>
                    <p className="text-gray-700">Em caso de fusão, aquisição ou venda de ativos</p>
                  </div>
                </div>
                <p className="text-gray-700 mt-4">
                  Não vendemos, alugamos ou comercializamos seus dados pessoais para terceiros.
                </p>
              </div>

              <div className="mb-8">
                <h3 className="text-xl font-semibold text-gray-900 mb-4">6. Segurança dos Dados</h3>
                <p className="text-gray-700 mb-4">
                  Implementamos medidas técnicas e organizacionais para proteger seus dados:
                </p>
                <ul className="list-disc list-inside text-gray-700 space-y-2 ml-4">
                  <li>Criptografia de dados em trânsito (SSL/TLS) e em repouso</li>
                  <li>Controles de acesso com autenticação e autorização</li>
                  <li>Backups automáticos diários</li>
                  <li>Monitoramento contínuo de segurança</li>
                  <li>Política de senhas fortes</li>
                  <li>Testes regulares de segurança</li>
                </ul>
                <p className="text-gray-700 mt-4">
                  Apesar de nossos esforços, nenhum sistema é 100% seguro. Encorajamos você a manter suas credenciais protegidas e notificar-nos imediatamente sobre qualquer suspeita de violação.
                </p>
              </div>

              <div className="mb-8">
                <h3 className="text-xl font-semibold text-gray-900 mb-4">7. Retenção de Dados</h3>
                <p className="text-gray-700 mb-4">
                  Mantemos seus dados pelo tempo necessário para:
                </p>
                <ul className="list-disc list-inside text-gray-700 space-y-2 ml-4">
                  <li>Fornecer o serviço enquanto sua conta estiver ativa</li>
                  <li>Cumprir obrigações legais (até 5 anos para dados fiscais)</li>
                  <li>Resolver disputas e fazer cumprir acordos</li>
                  <li>30 dias após término do período de teste (contas não convertidas)</li>
                  <li>90 dias após cancelamento da assinatura (para possível reativação)</li>
                </ul>
                <p className="text-gray-700 mt-4">
                  Após esses períodos, os dados serão anonimizados ou deletados de forma segura.
                </p>
              </div>

              <div className="mb-8">
                <h3 className="text-xl font-semibold text-gray-900 mb-4">8. Seus Direitos (LGPD)</h3>
                <p className="text-gray-700 mb-4">
                  De acordo com a LGPD, você tem direito a:
                </p>
                <div className="bg-purple-50 border border-purple-200 rounded-lg p-6">
                  <ul className="space-y-3 text-gray-800">
                    <li className="flex items-start">
                      <span className="font-semibold mr-2">✓</span>
                      <span><strong>Confirmação e acesso:</strong> Saber se tratamos seus dados e acessá-los</span>
                    </li>
                    <li className="flex items-start">
                      <span className="font-semibold mr-2">✓</span>
                      <span><strong>Correção:</strong> Corrigir dados incompletos, inexatos ou desatualizados</span>
                    </li>
                    <li className="flex items-start">
                      <span className="font-semibold mr-2">✓</span>
                      <span><strong>Anonimização ou exclusão:</strong> Solicitar anonimização ou exclusão de dados desnecessários</span>
                    </li>
                    <li className="flex items-start">
                      <span className="font-semibold mr-2">✓</span>
                      <span><strong>Portabilidade:</strong> Receber seus dados em formato estruturado</span>
                    </li>
                    <li className="flex items-start">
                      <span className="font-semibold mr-2">✓</span>
                      <span><strong>Informação:</strong> Conhecer entidades com quem compartilhamos dados</span>
                    </li>
                    <li className="flex items-start">
                      <span className="font-semibold mr-2">✓</span>
                      <span><strong>Revogação de consentimento:</strong> Retirar consentimento a qualquer momento</span>
                    </li>
                    <li className="flex items-start">
                      <span className="font-semibold mr-2">✓</span>
                      <span><strong>Oposição:</strong> Opor-se a tratamento realizado sem consentimento</span>
                    </li>
                  </ul>
                </div>
                <p className="text-gray-700 mt-4">
                  Para exercer seus direitos, entre em contato com nosso Encarregado de Proteção de Dados (DPO).
                </p>
              </div>

              <div className="mb-8">
                <h3 className="text-xl font-semibold text-gray-900 mb-4">9. Cookies e Tecnologias Similares</h3>
                <p className="text-gray-700 mb-4">
                  Utilizamos cookies e tecnologias similares para:
                </p>
                <ul className="list-disc list-inside text-gray-700 space-y-2 ml-4">
                  <li><strong>Cookies essenciais:</strong> Necessários para o funcionamento do Sistema (sessão, autenticação)</li>
                  <li><strong>Cookies de preferências:</strong> Armazenam suas configurações e preferências</li>
                  <li><strong>Cookies analíticos:</strong> Coletam informações sobre uso do Sistema (com seu consentimento)</li>
                </ul>
                <p className="text-gray-700 mt-4">
                  Você pode gerenciar cookies através das configurações do navegador, mas isso pode afetar algumas funcionalidades.
                </p>
              </div>

              <div className="mb-8">
                <h3 className="text-xl font-semibold text-gray-900 mb-4">10. Transferência Internacional</h3>
                <p className="text-gray-700">
                  Seus dados podem ser transferidos e armazenados em servidores localizados fora do Brasil, mantidos por nossos prestadores de serviço (Supabase, Stripe). Garantimos que essas transferências ocorram em conformidade com a LGPD e com cláusulas contratuais adequadas de proteção.
                </p>
              </div>

              <div className="mb-8">
                <h3 className="text-xl font-semibold text-gray-900 mb-4">11. Menores de Idade</h3>
                <p className="text-gray-700">
                  O Kllino não é destinado a menores de 18 anos. Não coletamos intencionalmente dados de menores. Se você acredita que coletamos dados de um menor, entre em contato para que possamos removê-los imediatamente.
                </p>
              </div>

              <div className="mb-8">
                <h3 className="text-xl font-semibold text-gray-900 mb-4">12. Alterações nesta Política</h3>
                <p className="text-gray-700">
                  Podemos atualizar esta Política de Privacidade periodicamente. Alterações significativas serão notificadas por email ou através de aviso no Sistema. A versão mais recente estará sempre disponível em nosso site.
                </p>
              </div>

              <div className="mb-8">
                <h3 className="text-xl font-semibold text-gray-900 mb-4">13. Encarregado de Proteção de Dados (DPO)</h3>
                <p className="text-gray-700 mb-4">
                  Para questões relacionadas à privacidade e proteção de dados, entre em contato com nosso DPO:
                </p>
                <div className="bg-gray-100 rounded-lg p-4">
                  <p className="text-gray-800"><strong>Email:</strong> <a href="mailto:dpo@kllino.com" className="text-blue-600 hover:underline">dpo@kllino.com</a></p>
                </div>
              </div>

              <div className="mb-8">
                <h3 className="text-xl font-semibold text-gray-900 mb-4">14. Autoridade Nacional de Proteção de Dados (ANPD)</h3>
                <p className="text-gray-700">
                  Você também tem o direito de apresentar reclamações à Autoridade Nacional de Proteção de Dados (ANPD) caso considere que seus direitos não foram respeitados. Mais informações em: <a href="https://www.gov.br/anpd" target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline">www.gov.br/anpd</a>
                </p>
              </div>

              <div className="mb-8">
                <h3 className="text-xl font-semibold text-gray-900 mb-4">15. Contato</h3>
                <p className="text-gray-700 mb-4">
                  Para dúvidas, solicitações ou exercício de direitos relacionados a esta Política:
                </p>
                <div className="bg-gray-100 rounded-lg p-4 space-y-2">
                  <p className="text-gray-800"><strong>Email geral:</strong> <a href="mailto:contato@kllino.com" className="text-blue-600 hover:underline">contato@kllino.com</a></p>
                  <p className="text-gray-800"><strong>Email do DPO:</strong> <a href="mailto:dpo@kllino.com" className="text-blue-600 hover:underline">dpo@kllino.com</a></p>
                </div>
              </div>
            </div>
          </section>

          <div className="border-t border-gray-200 pt-8 text-center text-sm text-gray-600">
            <p className="mb-2">
              Última atualização: 31 de Dezembro de 2025
            </p>
            <p>
              Versão 1.0 • Kllino Ltda • Todos os direitos reservados
            </p>
          </div>
        </div>
      </div>

      <Footer />
    </div>
  )
}
