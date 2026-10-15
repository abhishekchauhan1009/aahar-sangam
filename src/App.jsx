
import { useState, useEffect } from 'react'
import { supabase } from './supabase'
import './App.css'

function App() {
  const [page, setPage] = useState('home')
  const [isLogin, setIsLogin] = useState(true)
  const [session, setSession] = useState(null)

  const [name, setName] = useState('')
  const [role, setRole] = useState('restaurant')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)

  const [foodName, setFoodName] = useState('')
  const [restaurantName, setRestaurantName] = useState('')
  const [quantity, setQuantity] = useState('')
  const [pickupAddress, setPickupAddress] = useState('')
  const [availableUntil, setAvailableUntil] = useState('')
  const [donations, setDonations] = useState([])
  const [donationMessage, setDonationMessage] = useState('')
  const [donationLoading, setDonationLoading] = useState(false)

  const steps = [
    {
      number: '01',
      title: 'Restaurants Share',
      description:
        'Restaurants list their fresh, surplus food with quantity and pickup details.',
      icon: '🍲',
    },
    {
      number: '02',
      title: 'NGOs Connect',
      description:
        'NGOs discover available food and request what their communities need.',
      icon: '🤝',
    },
    {
      number: '03',
      title: 'Food Reaches People',
      description:
        'Coordinate pickup and help surplus meals reach people who need them.',
      icon: '💚',
    },
  ]

  useEffect(() => {
    let mounted = true

    supabase.auth.getSession().then(({ data, error }) => {
      if (!mounted) return

      if (error) {
        setMessage(error.message)
        return
      }

      setSession(data.session)
    })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, currentSession) => {
      setSession(currentSession)
    })

    return () => {
      mounted = false
      subscription.unsubscribe()
    }
  }, [])

  async function handleAuth(e) {
    e.preventDefault()
    setMessage('')
    setLoading(true)

    try {
      if (isLogin) {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        })

        if (error) throw error

        setMessage('Login successful! Welcome to आहार Sangam.')
        setPage('home')
      } else {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { name, role },
          },
        })

        if (error) throw error

        if (data.session) {
          setMessage('Account created successfully!')
          setPage('home')
        } else {
          setMessage(
            'Account created! Please check your email to confirm your account before logging in.'
          )
        }
      }
    } catch (error) {
      setMessage(error.message || 'Something went wrong.')
    } finally {
      setLoading(false)
    }
  }

  async function handleLogout() {
    const { error } = await supabase.auth.signOut()

    if (error) {
      setMessage(error.message)
      return
    }

    setMessage('You have logged out successfully.')
    setPage('home')
    setDonations([])
  }

  function openAuth(loginMode) {
    setIsLogin(loginMode)
    setMessage('')
    setPage('auth')
  }

  async function loadDonations() {
    if (!session) {
      setDonationMessage('Please log in to view food donations.')
      return
    }

    setDonationLoading(true)

    try {
      const { data, error } = await supabase
        .from('food_donations')
        .select('*')
        .order('created_at', { ascending: false })

      if (error) throw error

      setDonations(data || [])
    } catch (error) {
      setDonationMessage(error.message || 'Could not load donations.')
    } finally {
      setDonationLoading(false)
    }
  }

  
async function loadMyRequests() {
  if (!session) {
    setDonationMessage('Please log in to view your requests.')
    return
  }

  setDonationLoading(true)
  setDonationMessage('')

  try {
    const { data, error } = await supabase
      .from('food_donations')
      .select('*')
      .eq('reserved_by', session.user.id)
      .order('reserved_at', { ascending: false })

    if (error) throw error

    setDonations(data || [])
  } catch (error) {
    setDonationMessage(
      error.message || 'Could not load your requests.'
    )
  } finally {
    setDonationLoading(false)
  }
}

async function openMyRequests() {
  if (!session) {
    openAuth(true)
    return
  }

  setPage('requests')
  await loadMyRequests()
}


async function loadMyDonations() {
  if (!session) {
    setDonationMessage('Please log in to view your donations.')
    return
  }

  setDonationLoading(true)
  setDonationMessage('')

  try {
    const { data, error } = await supabase
      .from('food_donations')
      .select('*')
      .eq('created_by', session.user.id)
      .order('created_at', { ascending: false })

    if (error) throw error

    setDonations(data || [])
  } catch (error) {
    setDonationMessage(
      error.message || 'Could not load your donations.'
    )
  } finally {
    setDonationLoading(false)
  }
}

async function openMyDonations() {
  if (!session) {
    openAuth(true)
    return
  }

  setPage('my-donations')
  await loadMyDonations()
}


  async function openDonations() {
    if (!session) {
      openAuth(true)
      return
    }

    setPage('donations')
    await loadDonations()
  }

  async function handleDonationSubmit(e) {
    e.preventDefault()

    if (!session) {
      setDonationMessage('Please log in before submitting a donation.')
      return
    }

    setDonationLoading(true)
    setDonationMessage('')

    try {
      const { error } = await supabase
        .from('food_donations')
        .insert({
          restaurant_name: restaurantName,
          food_name: foodName,
          quantity,
          pickup_address: pickupAddress,
          available_until: availableUntil
            ? new Date(availableUntil).toISOString()
            : null,
        })

      if (error) throw error

      setFoodName('')
      setRestaurantName('')
      setQuantity('')
      setPickupAddress('')
      setAvailableUntil('')

      await loadDonations()
      setDonationMessage('Food donation added successfully!')
    } catch (error) {
      setDonationMessage(error.message || 'Could not submit donation.')
    } finally {
      setDonationLoading(false)
    }
  }

  async function handleReserveDonation(donationId) {
    setDonationMessage('Requesting food...')

    try {
      const { error } = await supabase.rpc(
        'reserve_food_donation',
        {
          p_donation_id: donationId,
        }
      )

      if (error) throw error

      await loadDonations()
      setDonationMessage('Food reserved successfully!')
    } catch (error) {
      setDonationMessage(
        error.message || 'Could not reserve food.'
      )
    }
  }

  if (page === 'auth') {
    return (
      <main className="auth-page">
        <section className="auth-card">
          <a
            className="brand"
            href="#home"
            onClick={(e) => {
              e.preventDefault()
              setPage('home')
              setMessage('')
            }}
          >
            आहार Sangam<span>.</span>
          </a>

          <p className="auth-eyebrow">GOOD FOOD. LESS WASTE.</p>

          <h1>{isLogin ? 'Welcome back!' : 'Join आहार Sangam'}</h1>

          <p className="auth-description">
            {isLogin
              ? 'Sign in to continue your food-saving journey.'
              : 'Connect surplus food with communities that need it.'}
          </p>

          <form onSubmit={handleAuth}>
            {!isLogin && (
              <>
                <label htmlFor="name">Full name / Organization</label>
                <input
                  id="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter your name"
                  autoComplete="name"
                  required
                />

                <label htmlFor="role">I am joining as</label>
                <select
                  id="role"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                >
                  <option value="restaurant">
                    Restaurant / Food Donor
                  </option>
                  <option value="ngo">NGO / Shelter</option>
                </select>
              </>
            )}

            <label htmlFor="email">Email address</label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              autoComplete="email"
              required
            />

            <label htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 6 characters"
              autoComplete={isLogin ? 'current-password' : 'new-password'}
              minLength={6}
              required
            />

            <button type="submit" disabled={loading}>
              {loading
                ? 'Please wait...'
                : isLogin
                  ? 'Sign In'
                  : 'Create Account'}
            </button>
          </form>

          {message && (
            <p className="auth-message" role="status">
              {message}
            </p>
          )}

          <p className="auth-switch">
            {isLogin ? "Don't have an account?" : 'Already registered?'}{' '}
            <button
              type="button"
              className="text-button"
              onClick={() => {
                setIsLogin(!isLogin)
                setMessage('')
              }}
            >
              {isLogin ? 'Sign Up' : 'Sign In'}
            </button>
          </p>

          <button
            type="button"
            className="back-home"
            onClick={() => {
              setPage('home')
              setMessage('')
            }}
          >
            ← Back to homepage
          </button>
        </section>
      </main>
    )
  }

if (page === 'my-donations') {
  return (
    <main className="donation-page">
      <div className="donation-container">
        <button
          type="button"
          onClick={openDonations}
        >
          ← Back to Food Donations
        </button>

        <h1>My Donations</h1>
        <p>Track the food donations you have added.</p>

        {donationMessage && (
          <p className="auth-message" role="status">
            {donationMessage}
          </p>
        )}

        {donationLoading ? (
          <p>Loading your donations...</p>
        ) : donations.length === 0 ? (
          <p>You haven't added any food donations yet.</p>
        ) : (
          <div className="donation-grid">
            {donations.map((donation) => (
              <article
                className="donation-item"
                key={donation.id}
              >
                <span className="donation-status">
                  {donation.status}
                </span>

                <h3>{donation.food_name}</h3>

                <p>
                  <strong>Restaurant:</strong>{' '}
                  {donation.restaurant_name}
                </p>

                <p>
                  <strong>Quantity:</strong>{' '}
                  {donation.quantity}
                </p>

                <p>
                  <strong>Pickup Address:</strong>{' '}
                  {donation.pickup_address}
                </p>

                

                {donation.reserved_at && (
                  <p>
                    <strong>Reserved At:</strong>{' '}
                    {new Date(
                      donation.reserved_at
                    ).toLocaleString()}
                  </p>
                )}

                {donation.available_until && (
                  <p>
                    <strong>Available Until:</strong>{' '}
                    {new Date(
                      donation.available_until
                    ).toLocaleString()}
                  </p>
                )}
              </article>
            ))}
          </div>
        )}
      </div>
    </main>
  )
}
  
if (page === 'requests') {
  return (
    <main className="donation-page">
      <div className="donation-container">
        <button
          type="button"
          onClick={openDonations}
        >
          ← Back to Food Donations
        </button>

        <h1>My Food Requests</h1>
        <p>View the food donations you have reserved.</p>

        {donationMessage && (
          <p className="auth-message" role="status">
            {donationMessage}
          </p>
        )}

        {donationLoading ? (
          <p>Loading your requests...</p>
        ) : donations.length === 0 ? (
          <p>You haven't reserved any food yet.</p>
        ) : (
          <div className="donation-grid">
            {donations.map((donation) => (
              <article
                className="donation-item"
                key={donation.id}
              >
                <span className="donation-status">
                  {donation.status}
                </span>

                <h3>{donation.food_name}</h3>

                <p>
                  <strong>Restaurant:</strong>{' '}
                  {donation.restaurant_name}
                </p>

                <p>
                  <strong>Quantity:</strong>{' '}
                  {donation.quantity}
                </p>

                <p>
                  <strong>Pickup Address:</strong>{' '}
                  {donation.pickup_address}
                </p>

                {donation.reserved_at && (
                  <p>
                    <strong>Reserved At:</strong>{' '}
                    {new Date(
                      donation.reserved_at
                    ).toLocaleString()}
                  </p>
                )}

                {donation.available_until && (
                  <p>
                    <strong>Available Until:</strong>{' '}
                    {new Date(
                      donation.available_until
                    ).toLocaleString()}
                  </p>
                )}
              </article>
            ))}
          </div>
        )}
      </div>
    </main>
  )
}


  if (page === 'donations') {
    return (
      <main className="donation-page">
        <div className="donation-container">
          <button
            className="back-home"
            onClick={() => setPage('home')}
          >
            ← Back to homepage
          </button>

          <h1>Food Donations</h1>
          <p>Share surplus food with communities that need it.</p>

          <section className="donation-card">
            <h2>List Surplus Food</h2>

            <form onSubmit={handleDonationSubmit}>
              <label htmlFor="restaurantName">Restaurant name</label>
              <input
                id="restaurantName"
                value={restaurantName}
                onChange={(e) => setRestaurantName(e.target.value)}
                placeholder="Enter restaurant name"
                required
              />

              <label htmlFor="foodName">Food name</label>
              <input
                id="foodName"
                value={foodName}
                onChange={(e) => setFoodName(e.target.value)}
                placeholder="e.g. Fresh vegetable meals"
                required
              />

              <label htmlFor="quantity">Quantity</label>
              <input
                id="quantity"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                placeholder="e.g. 20 meal boxes"
                required
              />

              <label htmlFor="pickupAddress">Pickup address</label>
              <textarea
                id="pickupAddress"
                value={pickupAddress}
                onChange={(e) => setPickupAddress(e.target.value)}
                placeholder="Enter full pickup address"
                required
                rows={3}
              />

          

              <label htmlFor="availableUntil">
                Available until (optional)
              </label>
              <input
                id="availableUntil"
                type="datetime-local"
                value={availableUntil}
                onChange={(e) => setAvailableUntil(e.target.value)}
              />

              <button type="submit" disabled={donationLoading}>
                {donationLoading ? 'Please wait...' : 'Submit Donation'}
              </button>
            </form>
          </section>

          <section className="donation-list">
            <div className="donation-list-heading">
              <h2>Available Food</h2>
              <button
                type="button"
                className="text-button"
                onClick={loadDonations}
                disabled={donationLoading}
              >
                Refresh
              </button>

              <button
  type="button"
  onClick={openMyRequests}
  disabled={donationLoading}
>
  My Food Requests
</button>

              <button
                type="button"
                className="text-button"
                onClick={openMyDonations}
                disabled={donationLoading}
              >
                My Donations
              </button>
            </div>

            {donationMessage && (
              <p className="auth-message" role="status">
                {donationMessage}
              </p>
            )}

            {donationLoading && <p>Loading donations...</p>}

            {!donationLoading && donations.length === 0 && (
              <p>No donations found yet. Add the first donation!</p>
            )}

            <div className="donation-grid">
              {donations.map((donation) => (
                <article className="donation-item" key={donation.id}>
                  <span className="donation-status">
                    {donation.status}
                  </span>

                  <h3>{donation.food_name}</h3>

                  <p>
                    <strong>Restaurant:</strong>{' '}
                    {donation.restaurant_name}
                  </p>

                  <p>
                    <strong>Quantity:</strong> {donation.quantity}
                  </p>

                  <p>
                    <strong>Pickup:</strong> {donation.pickup_address}
                  </p>

                  {donation.available_until && (
                    <p>
                      <strong>Available until:</strong>{' '}
                      {new Date(
                        donation.available_until
                      ).toLocaleString()}
                    </p>
                  )}

                  {donation.status === 'available' && (
                    <button
                      type="button"
                      onClick={() => handleReserveDonation(donation.id)}
                      disabled={donationLoading}
                    >
                      Request Food
                    </button>
                  )}
                </article>
              ))}
            </div>
          </section>
        </div>
      </main>
    )
  }

  return (
    <div className="app">
      <header className="navbar">
        <a className="brand" href="#home">
          <span className="brand-icon">♧</span>
          <span>
            आहार Sangam<span className="brand-dot">.</span>
          </span>
        </a>

        <nav className="nav-links">
          <a href="#home">Home</a>
          <a href="#how-it-works">How It Works</a>
          <a href="#about">About Us</a>
        </nav>

        <div className="nav-actions">
          {session ? (
            <>
              <button
                className="login-link"
                onClick={openDonations}
              >
                Food Donations
              </button>

              <button
                className="button button-small"
                onClick={handleLogout}
              >
                Log out
              </button>
            </>
          ) : (
            <>
              <button
                className="login-link"
                onClick={() => openAuth(true)}
              >
                Log in
              </button>

              <button
                className="button button-small"
                onClick={() => openAuth(false)}
              >
                Get Started ↗
              </button>
            </>
          )}
        </div>
      </header>

      {message && (
        <div className="home-message" role="status">
          {message}
          <button
            onClick={() => setMessage('')}
            aria-label="Dismiss message"
          >
            ×
          </button>
        </div>
      )}

      <main>
        <section className="hero" id="home">
          <div className="hero-content">
            <div className="eyebrow">
              <span className="live-dot" />
              TOGETHER FOR A ZERO-WASTE FUTURE
            </div>

            <h1>
              Good food deserves
              <br />
              a <span>second chance.</span>
            </h1>

            <p className="hero-description">
              Connecting restaurants with NGOs to rescue surplus food
              and deliver hope to communities that need it most.
            </p>

            <div className="hero-actions">
              <button
                className="button"
                onClick={() => {
                  if (session) {
                    openDonations()
                  } else {
                    openAuth(false)
                  }
                }}
              >
                Start Donating <span>↗</span>
              </button>

              <a
                className="button button-outline"
                href="#how-it-works"
              >
                Discover How It Works <span>→</span>
              </a>
            </div>

            <div className="trust-row">
              <div className="trust-icon">✓</div>
              <p>For restaurants, NGOs and shelters</p>
            </div>
          </div>

          <div className="hero-visual">
            <img
              className="hero-image"
              src="https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRTRV4VNNiltSfbz2Te37jPb1bEYso8tgtwsFRTxzGF3A&s=10"
              alt="Fresh, colorful food ready to be shared"
            />

            <div className="image-label">
              <span className="image-label-icon">♥</span>
              <div>
                <strong>Share more. Waste less.</strong>
                <p>Small actions. Meaningful impact.</p>
              </div>
            </div>

            <div className="floating-leaf">✳</div>
          </div>
        </section>

        <section className="impact-strip" id="about">
          <div>
            <span className="impact-icon">♻</span>
            <div>
              <strong>Reduce Food Waste</strong>
              <p>Give surplus food a purpose</p>
            </div>
          </div>

          <div>
            <span className="impact-icon">♡</span>
            <div>
              <strong>Support Communities</strong>
              <p>Connect food with real needs</p>
            </div>
          </div>

          <div>
            <span className="impact-icon">◎</span>
            <div>
              <strong>Build Trust</strong>
              <p>Work with verified partners</p>
            </div>
          </div>
        </section>

        <section className="steps-section" id="how-it-works">
          <div className="section-heading">
            <span className="section-label">
              HOW आहार Sangam WORKS
            </span>

            <h2>
              From surplus to <span>shared hope.</span>
            </h2>

            <p>
              A simple connection can make a meaningful difference.
            </p>
          </div>

          <div className="steps-grid">
            {steps.map((step) => (
              <article className="step-card" key={step.number}>
                <div className="step-top">
                  <span className="step-icon">{step.icon}</span>
                  <span className="step-number">{step.number}</span>
                </div>

                <h3>{step.title}</h3>
                <p>{step.description}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="join-section" id="join">
          <div>
            <span className="section-label">
              BE PART OF THE CHANGE
            </span>

            <h2>There is a place for everyone at the table.</h2>

            <p>
              Choose how you want to make a difference with आहार Sangam.
            </p>
          </div>

          <div className="join-actions">
            <button
              className="button"
              onClick={() => {
                setRole('restaurant')
                openAuth(false)
              }}
            >
              I'm a Restaurant ↗
            </button>

            <button
              className="button button-light"
              onClick={() => {
                setRole('ngo')
                openAuth(false)
              }}
            >
              I'm an NGO ↗
            </button>
          </div>
        </section>
      </main>

      <footer className="footer">
        <a className="brand" href="#home">
          <span className="brand-icon">♧</span>
          <span>
            आहार Sangam<span className="brand-dot">.</span>
          </span>
        </a>

        <p>Save food. Share hope. Build a better tomorrow.</p>

        <span>© {new Date().getFullYear()} आहार Sangam</span>
      </footer>
    </div>
  )
}

export default App
