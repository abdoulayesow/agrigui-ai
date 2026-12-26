import { Hono } from 'hono';
import {
  headBoilerplate,
  CSS_RESET,
  CSS_VARIABLES,
  navHtml,
  footerHtml,
  NAV_CSS_LIGHT,
  FOOTER_CSS_LIGHT,
} from '../lib/html-shell.js';
import { CONTACT_EMAIL } from '../lib/constants.js';
import { ACCOUNT_DELETION_COMMAND } from '../lib/intent.js';

const legal = new Hono();

const PRIVACY_LAST_UPDATED = '26 d\u00e9cembre 2026';
const TERMS_LAST_UPDATED = '19 mars 2026';

const NAV_LINKS = [
  { href: '/#fonctionnalites', label: 'Services' },
  { href: '/#comment-ca-marche', label: 'Comment' },
  { href: '/#couverture', label: 'Couverture' },
];

const pageShell = (title: string, lastUpdated: string, body: string) => `<!DOCTYPE html>
<html lang="fr">
<head>
  ${headBoilerplate(title)}
  <style>
    ${CSS_RESET}
    ${CSS_VARIABLES}

    body {
      font-family: var(--font-body);
      font-weight: 400;
      line-height: 1.7;
      color: var(--text-dark);
      background: var(--surface-light);
      -webkit-text-size-adjust: 100%;
      -webkit-font-smoothing: antialiased;
    }

    ${NAV_CSS_LIGHT}

    /* Document content */
    .container {
      max-width: 680px;
      margin: 0 auto;
      padding: 6.5rem 1.25rem 3rem;
    }
    .page-title {
      font-family: var(--font-display);
      font-size: clamp(1.8rem, 4vw, 2.4rem);
      font-weight: 700;
      color: var(--green);
      margin-bottom: 0.5rem;
    }
    .page-subtitle {
      font-size: 0.9rem;
      color: var(--text-muted);
      margin-bottom: 2.5rem;
      padding-bottom: 2rem;
      border-bottom: 1px solid var(--color-border);
    }
    h2 {
      font-family: var(--font-display);
      font-size: 1.2rem;
      font-weight: 600;
      color: var(--green);
      margin: 2.25rem 0 0.75rem;
      padding-bottom: 0.4rem;
      border-bottom: 1px solid var(--color-border);
    }
    p, li {
      font-family: var(--font-body);
      font-size: 0.95rem;
      color: var(--text-body);
      line-height: 1.75;
    }
    p { margin-bottom: 0.75rem; }
    ul { padding-left: 1.25rem; margin-bottom: 0.75rem; }
    li { margin-bottom: 0.35rem; }
    strong { color: var(--text-dark); }
    a { color: var(--green); transition: color 0.2s; }
    a:hover { color: var(--green-light); }
    .date {
      text-align: center;
      font-size: 0.8rem;
      color: var(--text-muted);
      margin-top: 3rem;
      padding-top: 1.5rem;
      border-top: 1px solid var(--color-border);
    }

    ${FOOTER_CSS_LIGHT}

    @media (max-width: 640px) {
      .container { padding: 5.5rem 1rem 2rem; }
      .page-title { margin-bottom: 0.25rem; }
      .nav-links { gap: 1rem; }
      .nav-links a { font-size: 0.8rem; }
      footer.footer-light { padding: 1.5rem 1.25rem 2rem; }
    }
  </style>
</head>
<body>

  ${navHtml(NAV_LINKS)}

  <div class="container">
    <h1 class="page-title">${title}</h1>
    <p class="page-subtitle">Agri'Gui AI — Votre conseiller agricole intelligent</p>
    ${body}
    <div class="date">Derni\u00e8re mise \u00e0 jour : ${lastUpdated}</div>
  </div>

  ${footerHtml('light')}

</body>
</html>`;

legal.get('/privacy', (c) => {
  const body = `
    <h2>1. Introduction</h2>
    <p>
      Agri'Gui AI est un service de conseil agricole accessible via WhatsApp, destin\u00e9 aux
      agriculteurs, mara\u00eechers, agents de vulgarisation et fournisseurs d'intrants en Afrique de
      l'Ouest (S\u00e9n\u00e9gal, Guin\u00e9e, C\u00f4te d'Ivoire). La pr\u00e9sente politique d\u00e9crit comment nous
      collectons, utilisons et prot\u00e9geons vos donn\u00e9es personnelles.
    </p>

    <h2>2. Donn\u00e9es collect\u00e9es</h2>
    <p>Nous collectons les donn\u00e9es suivantes dans le cadre de l'utilisation du service :</p>
    <ul>
      <li><strong>Num\u00e9ro de t\u00e9l\u00e9phone WhatsApp</strong> — identifiant unique de votre compte</li>
      <li><strong>Nom de profil</strong> — le nom que vous donnez \u00e0 votre profil</li>
      <li><strong>Pays, r\u00e9gion/pr\u00e9fecture et localit\u00e9</strong> — pour personnaliser les conseils agricoles</li>
      <li><strong>Position partag\u00e9e</strong> — les coordonn\u00e9es d'une position que vous envoyez dans la conversation</li>
      <li><strong>Cultures d\u00e9clar\u00e9es</strong> — les cultures que vous cultivez</li>
      <li><strong>Historique des conversations</strong> — vos \u00e9changes avec le service</li>
      <li><strong>Photos</strong> — images de cultures envoy\u00e9es pour diagnostic</li>
      <li><strong>Notes vocales</strong> — messages audio envoy\u00e9s au service</li>
      <li><strong>Demande d'acc\u00e8s</strong> — le nom, le r\u00f4le, le pays, la r\u00e9gion et les cultures que vous indiquez en demandant l'acc\u00e8s, ainsi que le code de parrainage d'un agent si vous en utilisez un</li>
      <li><strong>R\u00e9ponses non remises</strong> — le texte d'une r\u00e9ponse que nous n'avons pas pu vous envoyer, conserv\u00e9 jusqu'\u00e0 la suppression de vos donn\u00e9es</li>
    </ul>

    <h2>3. Finalit\u00e9 du traitement</h2>
    <p>Vos donn\u00e9es sont utilis\u00e9es exclusivement pour :</p>
    <ul>
      <li>Fournir des conseils agricoles personnalis\u00e9s selon votre r\u00e9gion et vos cultures</li>
      <li>Identifier les maladies et ravageurs \u00e0 partir de vos photos</li>
      <li>Communiquer les prix du march\u00e9 pertinents pour votre zone</li>
      <li>Vous connecter aux fournisseurs d'intrants \u00e0 proximit\u00e9</li>
      <li>Am\u00e9liorer la qualit\u00e9 du service</li>
    </ul>

    <h2>4. Technologies tierces</h2>
    <p>Pour d\u00e9livrer le service, nous faisons appel aux prestataires suivants :</p>
    <ul>
      <li><strong>WhatsApp / Meta</strong> — canal de messagerie (soumis \u00e0 la
        <a href="https://www.whatsapp.com/legal/privacy-policy" target="_blank" rel="noopener">politique de confidentialit\u00e9 de WhatsApp</a>)</li>
      <li><strong>Claude AI (Anthropic)</strong> — g\u00e9n\u00e9ration des conseils agricoles</li>
      <li><strong>OpenAI</strong> — transcription des notes vocales</li>
      <li><strong>Neon PostgreSQL</strong> — h\u00e9bergement de la base de donn\u00e9es</li>
      <li><strong>Render</strong> — h\u00e9bergement de l'application, par laquelle transitent vos messages</li>
      <li><strong>Open-Meteo</strong> — pr\u00e9visions m\u00e9t\u00e9o ; seules les coordonn\u00e9es de votre r\u00e9gion sont transmises</li>
      <li><strong>Google Fonts</strong> — polices des pages de ce site ; votre adresse IP parvient \u00e0 Google quand vous ouvrez une page</li>
    </ul>

    <h2>5. Stockage et s\u00e9curit\u00e9</h2>
    <p>
      Vos donn\u00e9es sont stock\u00e9es dans une base de donn\u00e9es PostgreSQL h\u00e9berg\u00e9e par Neon. Toutes les
      communications sont chiffr\u00e9es en transit (TLS). Nous ne vendons jamais vos donn\u00e9es
      personnelles \u00e0 des tiers.
    </p>
    <p>
      L'administrateur du service peut consulter votre profil et vos conversations pour
      l'assistance et le suivi de la qualit\u00e9 des conseils.
    </p>
    <p>
      Si vous avez rejoint le service avec le code d'un agent de vulgarisation, cet agent peut voir
      votre nom de profil, votre r\u00e9gion, vos cultures, les quatre derniers chiffres de votre num\u00e9ro
      et la date de votre derni\u00e8re activit\u00e9. Il ne voit pas vos conversations.
    </p>

    <h2>6. Conservation des donn\u00e9es</h2>
    <ul>
      <li><strong>Historique des conversations</strong> — conserv\u00e9 pour assurer la continuit\u00e9 du service et la personnalisation des conseils</li>
      <li><strong>Photos et notes vocales</strong> — les fichiers image et audio sont trait\u00e9s pour l'analyse et ne sont pas conserv\u00e9s. Restent dans l'historique : le texte transcrit de la note vocale, l'identifiant WhatsApp de la photo et sa l\u00e9gende, et le texte du diagnostic</li>
      <li><strong>Profil utilisateur</strong> — conserv\u00e9 tant que le compte est actif</li>
      <li><strong>Trace d'un effacement</strong> — apr\u00e8s un effacement, le journal du service garde les dates (acc\u00e8s accord\u00e9, retir\u00e9 ou refus\u00e9, effacement), le nombre d'\u00e9l\u00e9ments supprim\u00e9s et une empreinte de votre num\u00e9ro calcul\u00e9e avec une cl\u00e9 secr\u00e8te, sans votre nom ni votre num\u00e9ro en clair</li>
    </ul>

    <h2>7. Vos droits</h2>
    <p>Vous disposez des droits suivants concernant vos donn\u00e9es :</p>
    <ul>
      <li><strong>Acc\u00e8s et export</strong> — demandez une copie de vos donn\u00e9es par email \u00e0 ${CONTACT_EMAIL} ; elle est pr\u00e9par\u00e9e manuellement</li>
      <li><strong>Suppression</strong> — envoyez <strong>${ACCOUNT_DELETION_COMMAND}</strong> via WhatsApp, puis confirmez, pour effacer vos donn\u00e9es. Cette commande fonctionne tant que votre acc\u00e8s est actif. Si votre demande est encore en attente ou a \u00e9t\u00e9 refus\u00e9e, ou si votre acc\u00e8s a \u00e9t\u00e9 retir\u00e9, \u00e9crivez \u00e0 ${CONTACT_EMAIL}</li>
      <li><strong>Rectification</strong> — mettez \u00e0 jour votre profil (r\u00e9gion, cultures) \u00e0 tout moment via WhatsApp</li>
    </ul>

    <h2>8. Partage des donn\u00e9es</h2>
    <p>
      Nous ne vendons pas vos donn\u00e9es. Elles sont partag\u00e9es avec les prestataires techniques
      list\u00e9s \u00e0 la section 4, dans le strict cadre de la fourniture du service, et avec l'agent de
      vulgarisation qui vous a parrain\u00e9, dans la limite d\u00e9crite \u00e0 la section 5. Les
      fournisseurs d'intrants partenaires ne re\u00e7oivent vos coordonn\u00e9es que si vous en faites
      express\u00e9ment la demande.
    </p>

    <h2>9. Modifications</h2>
    <p>
      Nous nous r\u00e9servons le droit de modifier cette politique. La date de derni\u00e8re mise \u00e0 jour
      affich\u00e9e en bas de cette page change \u00e0 chaque modification.
    </p>

    <h2>10. Contact</h2>
    <p>
      Pour toute question relative \u00e0 vos donn\u00e9es personnelles, contactez-nous via WhatsApp ou par
      email \u00e0 <strong>${CONTACT_EMAIL}</strong>.
    </p>`;

  return c.html(pageShell('Politique de confidentialit\u00e9', PRIVACY_LAST_UPDATED, body));
});

legal.get('/terms', (c) => {
  const body = `
    <h2>1. Acceptation des conditions</h2>
    <p>
      En utilisant le service Agri'Gui AI via WhatsApp, vous acceptez les pr\u00e9sentes conditions
      g\u00e9n\u00e9rales d'utilisation. Si vous n'acceptez pas ces conditions, veuillez cesser d'utiliser
      le service.
    </p>

    <h2>2. Description du service</h2>
    <p>
      Agri'Gui AI est un service de conseil agricole automatis\u00e9 accessible via WhatsApp. Il
      fournit des informations sur les pratiques culturales, l'identification de maladies, les
      prix du march\u00e9 et les fournisseurs d'intrants.
    </p>
    <p>
      <strong>Agri'Gui AI est un outil d'aide \u00e0 la d\u00e9cision. Il ne remplace pas une consultation
      agronomique professionnelle.</strong>
    </p>

    <h2>3. Limitation de responsabilit\u00e9</h2>
    <p>
      Les conseils fournis par Agri'Gui AI sont \u00e0 titre informatif uniquement. Nous ne
      garantissons pas l'exactitude, l'exhaustivit\u00e9 ou l'actualit\u00e9 des informations fournies.
    </p>
    <ul>
      <li>Agri'Gui AI <strong>n'est pas responsable</strong> des pertes de r\u00e9colte, dommages ou
        pr\u00e9judices r\u00e9sultant de l'application des conseils fournis</li>
      <li>Les prix du march\u00e9 sont indicatifs et peuvent varier</li>
      <li>L'identification de maladies par photo est une aide au diagnostic, pas un diagnostic
        d\u00e9finitif</li>
    </ul>

    <h2>4. Utilisation acceptable</h2>
    <p>En utilisant le service, vous vous engagez \u00e0 :</p>
    <ul>
      <li>Utiliser un seul compte par num\u00e9ro de t\u00e9l\u00e9phone</li>
      <li>Ne pas utiliser de syst\u00e8mes automatis\u00e9s (bots) pour interagir avec le service</li>
      <li>Ne pas utiliser le service \u00e0 des fins ill\u00e9gales ou non autoris\u00e9es</li>
      <li>Ne pas tenter de perturber ou compromettre le fonctionnement du service</li>
      <li>Fournir des informations exactes lors de l'inscription (r\u00e9gion, cultures)</li>
    </ul>

    <h2>5. Propri\u00e9t\u00e9 intellectuelle</h2>
    <p>
      Le contenu g\u00e9n\u00e9r\u00e9 par Agri'Gui AI (textes, conseils, analyses) reste la propri\u00e9t\u00e9 de
      l'op\u00e9rateur du service. Vous conservez tous les droits sur les photos et messages que vous
      envoyez.
    </p>

    <h2>6. Suspension et r\u00e9siliation</h2>
    <p>
      Nous nous r\u00e9servons le droit de suspendre ou r\u00e9silier votre acc\u00e8s au service en cas de
      violation des pr\u00e9sentes conditions, notamment en cas d'utilisation abusive, frauduleuse ou
      contraire aux bonnes pratiques.
    </p>

    <h2>7. Droit applicable</h2>
    <p>
      Les pr\u00e9sentes conditions sont r\u00e9gies par le droit applicable dans le pays de r\u00e9sidence de
      l'utilisateur (S\u00e9n\u00e9gal, Guin\u00e9e ou C\u00f4te d'Ivoire). Tout litige sera soumis aux tribunaux
      comp\u00e9tents du pays concern\u00e9.
    </p>`;

  return c.html(pageShell('Conditions g\u00e9n\u00e9rales d\'utilisation', TERMS_LAST_UPDATED, body));
});

export { legal };
