import React, { useState } from 'react';
import { Container, Row, Col, Card, Form, Button, Alert } from 'react-bootstrap';
import { useNavigate, useLocation } from 'react-router-dom';
import axios from '../../../configs/Apis';
import cookie from 'react-cookies';

function useQuery() {
  return new URLSearchParams(useLocation().search);
}

const VerifyOtpPage = () => {
  const navigate = useNavigate();
  const query = useQuery();
  const email = query.get('email') || '';

  const [otp, setOtp] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!otp || otp.trim().length === 0) return setError('Vui lòng nhập OTP');
    try {
      setLoading(true);
      setError('');
      const resp = await axios.post('/user/password/otp', { email, otp });
      if (resp.data && resp.data.success) {
        // store tokenUser in a client-accessible cookie as a fallback for reset step
        const token = resp.data?.data?.tokenUser;
        if (token) {
          try { cookie.save('tokenUser', token, { path: '/' }); } catch (_) {}
        }
        navigate('/forgot-password/reset');
      } else {
        setError(resp.data?.message || 'Xác thực OTP thất bại');
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Lỗi kết nối');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Container className="py-5">
      <Row className="justify-content-center">
        <Col md={6} lg={5}>
          <Card>
            <Card.Header className="text-center"><h3>Nhập mã OTP</h3></Card.Header>
            <Card.Body>
              {error && <Alert variant="danger" dismissible onClose={() => setError('')}>{error}</Alert>}

              <Form onSubmit={handleSubmit}>
                <Form.Group className="mb-3">
                  <Form.Label>Email</Form.Label>
                  <Form.Control type="email" value={email} readOnly />
                </Form.Group>

                <Form.Group className="mb-3">
                  <Form.Label>OTP</Form.Label>
                  <Form.Control type="text" placeholder="Nhập mã OTP" value={otp} onChange={e => setOtp(e.target.value)} />
                </Form.Group>

                <div className="d-grid">
                  <Button type="submit" variant="primary" disabled={loading}>{loading ? 'Đang xác thực...' : 'Xác thực OTP'}</Button>
                </div>
              </Form>
            </Card.Body>
          </Card>
        </Col>
      </Row>
    </Container>
  );
};

export default VerifyOtpPage;
