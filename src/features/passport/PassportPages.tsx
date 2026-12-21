import type { Country, PlayerSession, PublicProfile } from '@myaiworld/protocol'
import type { PassportArt } from '../../../../assets/system/templates/passport/artwork'
import { PassportCover } from './PassportCover'
import { Portrait } from './Portrait'

const format = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'UTC',
  day: '2-digit',
  month: 'short',
  year: '2-digit',
})
const date = (time?: number) => (time === undefined ? '—' : format.format(time).toUpperCase())

export function PassportPages({
  country,
  profile,
  birth,
  player,
  art,
  open,
  id,
}: {
  country: Country
  profile: PublicProfile
  birth?: Country
  player: PlayerSession
  art?: PassportArt
  open: boolean
  id: string
}) {
  const book = country.passport
  const length = Array.from(profile.name).length
  const hash = book?.hash.slice(2).toUpperCase()
  const number = book ? '№ ' + String(book.serial).padStart(6, '0') : 'PENDING'
  return (
    <div className="book-stage" id={id + '-pages'}>
      <div className="book-body" lang="en">
        <PassportCover {...{ country, art, player, open }} />
        <div className="id-page" aria-hidden={!open}>
          <div className="id-head">
            <strong>PASSPORT</strong>
            <span className="issuer">{country.name}</span>
            <b className={number.length > 9 ? 'long' : ''}>{number}</b>
          </div>
          <div className="citizen">
            <div className="id-photo">
              <Portrait code={profile.avatar} />
            </div>
            <div className="credentials">
              <div className="name-field">
                <small>Full name</small>
                <bdi title={profile.name} className={length > 8 ? 'long-name' : ''}>
                  {profile.name}
                </bdi>
              </div>
              <div>
                <small>Nationality</small>
                {country.name}
              </div>
              <div>
                <small>Date of birth</small>
                {date(birth?.passport?.issuedAt)}
              </div>
              <div>
                <small>Place of birth</small>
                {birth?.name ?? '—'}
              </div>
              <div>
                <small>Date of issue</small>
                {date(book?.issuedAt)}
              </div>
              <div>
                <small>Expiry</small>Lifetime
              </div>
            </div>
          </div>
          <div className="address">
            <span>Holder address</span>
            <b title={player.address}>
              {player.address.slice(0, 7)}…{player.address.slice(-6)}
            </b>
          </div>
          <div className="hash">
            {hash ? (
              <>
                <span>{hash.slice(0, 32)}</span>
                <span>{hash.slice(32)}</span>
              </>
            ) : (
              'PENDING ISSUANCE'
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
