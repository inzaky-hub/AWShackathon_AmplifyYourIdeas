
interface ProofCard { id:string; title:string; bullets:string[]; note:string; time:string }

const CARDS: ProofCard[] = [
  { id:'1', title:'Reunion client Horizon', bullets:['Cartographie des flux de tresorerie','Reduction des delais de cloture','Nouvelle methode hebdomadaire'], note:'2 pieces jointes et 2 competences a confirmer.', time:'Il y a 2 heures' },
  { id:'2', title:'Audit terrain Abidjan', bullets:['18 justificatifs photographies','Rapprochement bons de commande','4 recommandations de conformite'], note:'Justificatifs photographies et classes automatiquement.', time:'Il y a 3 jours' },
  { id:'3', title:'Architecture projet web', bullets:['Base de donnees structuree','Synchronisation en temps reel','Suivi de code connecte'], note:'2 competences ajoutees a votre parcours.', time:'Il y a 5 jours' },
  { id:'4', title:'Negociation contrat B2B', bullets:['Comparatif ROI sur 12 mois','Renouvellement 24 mois signe','Extension de perimetre +18 %'], note:'Competence Negociation B2B confirmee.', time:'10 dec. 2026' },
  { id:'5', title:'Modelisation tresorerie 13S', bullets:['Previsionnel glissant 13 semaines','Alertes seuil de liquidite','Tableur modele exporte'], note:'Formation appliquee sur un cas client reel.', time:'06 dec. 2026' },
]

function SecHeader({ icon, title }: { icon:string; title:string }) {
  return (
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-2">
        <span className="material-symbols-outlined text-[18px] text-on-surface-variant" aria-hidden="true">{icon}</span>
        <h2 className="font-title text-title-md text-on-surface">{title}</h2>
      </div>
      <button type="button" aria-label={`Ajouter dans ${title}`} className="p-1 rounded text-on-surface-variant hover:bg-surface-container hover:text-on-surface transition-colors duration-state-change">
        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">add</span>
      </button>
    </div>
  )
}

function CardItem({ card }: { card:ProofCard }) {
  return (
    <article className="bg-surface border border-outline rounded-md shadow-card flex flex-col justify-between overflow-hidden hover:shadow-card-md transition-shadow duration-state-change">
      <div className="p-gutter-md flex flex-col gap-2">
        <h3 className="font-title text-title-md text-on-surface truncate">{card.title}</h3>
        <ul className="font-body text-body-sm text-on-surface-variant flex flex-col gap-1 list-disc pl-4">
          {card.bullets.map(b => <li key={b}>{b}</li>)}
        </ul>
        <p className="font-body text-body-sm text-on-surface-variant pt-1">{card.note}</p>
      </div>
      <footer className="px-gutter-md py-2.5 bg-surface-container-low border-t border-outline flex items-center justify-between">
        <span className="font-body text-body-sm text-on-surface-variant">{card.time}</span>
        <button type="button" aria-label="Options" className="text-on-surface-variant hover:text-on-surface transition-colors">
          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">more_vert</span>
        </button>
      </footer>
    </article>
  )
}

export function Dashboard() {
  return (
    <div className="flex-1 px-gutter-md lg:px-gutter-xl py-gutter-md flex flex-col gap-gutter-lg">
      <header className="flex items-center justify-between gap-gutter-md">
        <span className="font-title text-title-md text-on-surface">Notes et Memoire</span>
        <div className="flex items-center gap-gutter-sm">
          <button type="button" className="px-2.5 py-1 rounded text-on-surface-variant hover:bg-surface-container font-label text-label-md transition-colors duration-state-change">Partager</button>
          <div className="inline-flex items-center p-0.5 bg-surface-container rounded border border-outline-variant">
            <button type="button" aria-label="Vue grille" aria-pressed="true" className="p-1.5 rounded-sm bg-surface text-on-surface shadow-card">
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">grid_view</span>
            </button>
            <button type="button" aria-label="Vue colonnes" aria-pressed="false" className="p-1.5 rounded-sm text-on-surface-variant hover:text-on-surface">
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">view_column</span>
            </button>
          </div>
          <button type="button" aria-label="Plus d options" className="p-1.5 rounded text-on-surface-variant hover:bg-surface-container">
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">more_horiz</span>
          </button>
        </div>
      </header>

      <section aria-label="Recherche" className="flex flex-col gap-gutter-sm">
        <p className="font-body text-body-md text-on-surface-variant">Bonjour Amadou</p>
        <div className="relative flex items-center">
          <input type="search" placeholder="Rechercher une note, une preuve ou poser une question sur votre parcours..." className="w-full pl-4 pr-11 py-3 bg-surface-container-low border border-outline-variant rounded-md font-body text-body-lg text-on-surface placeholder:text-on-surface-variant focus:bg-surface focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary-container transition-colors duration-state-change" />
          <button type="button" aria-label="Historique" className="absolute right-3 text-on-surface-variant hover:text-on-surface">
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">history</span>
          </button>
        </div>
      </section>

      <section aria-label="Experiences et preuves" className="flex flex-col gap-gutter-sm">
        <SecHeader icon="folder_open" title="Experiences et Preuves" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md items-stretch">
          <button type="button" className="min-h-[210px] rounded-md border border-dashed border-outline bg-surface-container-low hover:bg-surface-container flex items-center justify-center gap-1.5 font-label text-label-lg text-on-surface-variant hover:text-on-surface transition-colors duration-state-change">
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">add</span>
            <span>Nouvelle note</span>
          </button>
          {CARDS.slice(0,2).map(c => <CardItem key={c.id} card={c} />)}
        </div>
      </section>

      <section aria-label="Projets et competences" className="flex flex-col gap-gutter-sm">
        <SecHeader icon="work_outline" title="Projets et Competences" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md items-stretch">
          {CARDS.slice(2,5).map(c => <CardItem key={c.id} card={c} />)}
        </div>
      </section>

      <section aria-label="Brouillons" className="flex flex-col gap-gutter-sm">
        <SecHeader icon="edit_note" title="Brouillons" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md items-stretch">
          {[{title:'Conformite fournisseurs',note:'Liste de sources externes desactivees par defaut.'},{title:'Trame CV Consultant',note:'Structure claire basee sur vos preuves verifiees.'},{title:'Preparation presentation',note:'Points cles pour la presentation du projet.'}].map(d => (
            <article key={d.title} className="bg-surface border border-outline rounded-md shadow-card p-gutter-md flex flex-col gap-1">
              <h3 className="font-title text-title-md text-on-surface truncate">{d.title}</h3>
              <p className="font-body text-body-sm text-on-surface-variant">{d.note}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  )
}
