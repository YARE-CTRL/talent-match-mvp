const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function seed() {
  console.log('Seeding job sources...');
  let sourceId;
  const { data: existingSource } = await supabase.from('job_sources').select('id').eq('name', 'Seed').single();
  
  if (existingSource) {
    sourceId = existingSource.id;
  } else {
    const { data: newSource } = await supabase.from('job_sources').insert({ name: 'Seed', source_type: 'manual' }).select('id').single();
    sourceId = newSource.id;
  }

  console.log('Seeding employers...');
  let employerId;
  const { data: existingEmp } = await supabase.from('employers').select('id').eq('normalized_name', 'techcorp').single();
  if (existingEmp) {
    employerId = existingEmp.id;
  } else {
    const { data: newEmp } = await supabase.from('employers').insert({ normalized_name: 'techcorp', display_name: 'TechCorp Solutions' }).select('id').single();
    employerId = newEmp.id;
  }

  console.log('Seeding jobs...');
  const jobs = [
    {
      title: 'Desarrollador Full Stack (React/Node)',
      description: 'Buscamos un desarrollador Full Stack con experiencia en React, Node.js y bases de datos relacionales como PostgreSQL. Debe saber trabajar con metodologías ágiles.',
      application_url: 'https://example.com/apply/1',
      workplace_type: 'remote',
      employer_id: employerId,
      source_id: sourceId,
      status: 'active'
    },
    {
      title: 'Analista de Soporte de Aplicaciones',
      description: 'Requerimos un analista de soporte para sistemas core y plataformas empresariales. Experiencia comprobada en resolución de incidentes, SQL (Oracle/PostgreSQL) y herramientas de monitoreo como Dynatrace o Splunk. Perfil analítico y proactivo.',
      application_url: 'https://example.com/apply/2',
      workplace_type: 'hybrid',
      employer_id: employerId,
      source_id: sourceId,
      status: 'active'
    },
    {
      title: 'Especialista en Marketing Digital',
      description: 'Buscamos experto en SEO, SEM y campañas de redes sociales. No requiere conocimientos de programación, pero sí manejo de herramientas de analítica y pauta publicitaria.',
      application_url: 'https://example.com/apply/3',
      workplace_type: 'remote',
      employer_id: employerId,
      source_id: sourceId,
      status: 'active'
    }
  ];

  for (const job of jobs) {
    const { error } = await supabase.from('jobs').insert(job);
    if (error) console.error('Error inserting job:', error);
    else console.log('Inserted job:', job.title);
  }
  
  console.log('Done seeding!');
}

seed();
