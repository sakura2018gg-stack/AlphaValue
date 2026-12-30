// Only approved PNGs ship. Unconfirmed artwork is restricted to isolated local QA.
module.exports = function brandFiles({personal=false}={}) {
  const preview = process.env.AV_LOGO_QA === '1' && !process.env.CI
  const files = {}
  for (const [key, row] of Object.entries(require('./assets/logos/audit.json'))) {
    if (!row.normalized || (!preview && !(personal && row.personal===true) && row.status !== 'approved')) continue
    if (!/^(CN:\d{6}|HK:\d{5}|US:[A-Z]{1,8})$/.test(key) ||
        row.normalized !== 'assets/logos/normalized/' + key.replace(':','-') + '.png') throw Error(key)
    files[key] = row.normalized
  }
  return files
}
module.exports.versions=files=>Object.fromEntries(Object.entries(files).map(([key,file])=>{
 if(!require('fs').existsSync(file))throw Error(key+' 缺少标准图 '+file)
 return [key,require('crypto').createHash('sha256').update(require('fs').readFileSync(file)).digest('hex').slice(0,12)]
}))
