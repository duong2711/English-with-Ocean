'use strict';

const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');

const BUNDLES = [
  {
    name: 'Main HTML page',
    output: 'index.html',
    parts: [
      'src/app/page/parts/00-document-shell-navigation-account.html',
      'src/app/page/parts/01-core-tabs-and-entertainment.html',
      'src/app/page/parts/02-skill-lab.html',
      'src/app/page/parts/03-learning-paths.html',
      'src/app/page/parts/04-upper-secondary-pages.html',
      'src/app/page/parts/05-lower-secondary-pages.html',
      'src/app/page/parts/06-footer-modals-and-script-loader.html',
    ]
  },
  {
    name: 'Main application runtime',
    output: 'scriptphonetics.js',
    parts: [
      'src/app/phonetics/parts/00-boot-pronunciation-and-recording.js',
      'src/app/phonetics/parts/01-account-security-and-teacher-tools.js',
      'src/app/phonetics/parts/02-navigation-dashboard-and-schedule.js',
      'src/app/phonetics/parts/03-news-grammar-and-lottery.js',
      'src/app/phonetics/parts/04-entertainment-dubbing-and-podcast.js',
      'src/app/phonetics/parts/05-primary-school-learning.js',
      'src/app/phonetics/parts/06-secondary-school-learning-and-conjunctions.js',
      'src/app/phonetics/parts/07-guides-and-learning-path-navigation.js',
      'src/app/phonetics/parts/08-custom-test-authoring-and-grading.js',
      'src/app/phonetics/parts/09-ielts-listening-and-reading-tests.js',
      'src/app/phonetics/parts/10-skill-lab-listening.js',
      'src/app/phonetics/parts/11-skill-lab-writing-and-reading.js',
      'src/app/phonetics/parts/12-skill-lab-speaking.js',
    ]
  },
  {
    name: 'Global application stylesheet',
    output: 'stylephonetics.css',
    parts: [
      'src/styles/phonetics/parts/00-foundation-navigation-learning-paths.css',
      'src/styles/phonetics/parts/01-account-and-authentication.css',
      'src/styles/phonetics/parts/02-pronunciation-recording-and-audio.css',
      'src/styles/phonetics/parts/03-grammar-and-news.css',
      'src/styles/phonetics/parts/04-games-and-vocabulary.css',
      'src/styles/phonetics/parts/05-film-and-assessment.css',
      'src/styles/phonetics/parts/06-skill-lab-and-writing.css',
      'src/styles/phonetics/parts/07-conjunctions-and-profile-pages.css',
      'src/styles/phonetics/parts/08-responsive-overrides-and-final-fixes.css',
    ]
  }
];

function assemble(bundle) {
  return bundle.parts
    .map((relativePath) => fs.readFileSync(path.join(ROOT, relativePath), 'utf8'))
    .join('');
}

function verifyBundles() {
  const mismatches = [];

  for (const bundle of BUNDLES) {
    const generated = assemble(bundle);
    const current = fs.readFileSync(path.join(ROOT, bundle.output), 'utf8');

    if (generated !== current) {
      mismatches.push(bundle.output);
    }
  }

  if (mismatches.length > 0) {
    throw new Error(
      'Source fragments do not match the checked-in browser bundles: ' +
      mismatches.join(', ') +
      '. Run: node scripts/build-source-bundles.cjs --write'
    );
  }

  return true;
}

function writeBundles() {
  for (const bundle of BUNDLES) {
    fs.writeFileSync(path.join(ROOT, bundle.output), assemble(bundle), 'utf8');
    process.stdout.write('Built ' + bundle.output + '\n');
  }
}

if (require.main === module) {
  const mode = process.argv[2];

  try {
    if (mode === '--check') {
      verifyBundles();
      process.stdout.write('All source fragments match their browser bundles exactly.\n');
    } else if (mode === '--write') {
      writeBundles();
    } else {
      process.stderr.write(
        'Usage:\n' +
        '  node scripts/build-source-bundles.cjs --check\n' +
        '  node scripts/build-source-bundles.cjs --write\n'
      );
      process.exitCode = 2;
    }
  } catch (error) {
    process.stderr.write((error && error.stack) ? error.stack + '\n' : String(error) + '\n');
    process.exitCode = 1;
  }
}

module.exports = {
  BUNDLES,
  assemble,
  verifyBundles,
  writeBundles
};
