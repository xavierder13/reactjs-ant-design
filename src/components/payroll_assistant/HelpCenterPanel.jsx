import { useEffect, useMemo, useState } from 'react';
import { Collapse, Empty, Input, List, Spin, Tag, Typography, App } from 'antd';
import { BulbOutlined } from '@ant-design/icons';
import payrollAssistantApi from '../../services/payroll/payrollAssistantApi';
import handleApiError from '../../utils/handleApiError';
import AssistantTopicView from './AssistantTopicView';
import { topicsForPath } from './helpCenterHelpers';

// The Help Center (no AI, the Payroll Assistant engine for every module): type
// the concern in your own words (English or Taglish), or browse by module; a
// topic opens as a short question → answer walk-through (with "Check my case"
// where the topic has one). Only the topics this user may read come back.
// Shared by the top-bar panel (`pathname` → "On this page") and the Help Center
// page. `onNavigate` = a step's page link was opened.
const HelpCenterPanel = ({ pathname, onNavigate }) => {
  const { message } = App.useApp();
  const [options, setOptions] = useState({ modules: [], topics: [], cutoffs: [], checks: [] });
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState(null); // null = browsing
  const [searching, setSearching] = useState(false);
  const [topicId, setTopicId] = useState(null);

  useEffect(() => {
    const load = async () => {
      try {
        const { data } = await payrollAssistantApi.options();
        setOptions(data);
      } catch (error) {
        handleApiError(error, message);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [message]);

  const search = async (q) => {
    const text = q.trim();
    if (!text) { setResults(null); return; }
    setSearching(true);
    try {
      const { data } = await payrollAssistantApi.search(text);
      setResults(data.topics);
    } catch (error) {
      handleApiError(error, message);
    } finally {
      setSearching(false);
    }
  };

  const here = useMemo(() => topicsForPath(options.topics || [], pathname), [options, pathname]);

  // module → its categories → topics, empty ones left out
  const byModule = useMemo(() => (options.modules || [])
    .map((m) => {
      const inModule = (options.topics || []).filter((t) => t.module === m.module);
      return {
        module: m.module,
        count: inModule.length,
        categories: m.categories
          .map((c) => ({ category: c, topics: inModule.filter((t) => t.category === c) }))
          .filter((g) => g.topics.length),
      };
    })
    .filter((m) => m.count), [options]);

  if (topicId) {
    return <AssistantTopicView topicId={topicId} options={options} onBack={() => setTopicId(null)} onNavigate={onNavigate} />;
  }

  const topicItem = (t) => (
    <List.Item style={{ cursor: 'pointer', padding: '8px 4px' }} onClick={() => setTopicId(t.id)}>
      <List.Item.Meta
        title={<span>{t.title} {t.check && <Tag color='blue' style={{ marginLeft: 4 }}>Check my case</Tag>}</span>}
        description={t.summary}
      />
    </List.Item>
  );

  return (
    <div>
      <Typography.Paragraph type='secondary' style={{ marginTop: 0 }}>
        <BulbOutlined /> Describe what you need in your own words — e.g. &quot;file leave&quot;, &quot;nakalimutan mag punch&quot;, &quot;loan deducted twice&quot;, &quot;bawal OT&quot;.
      </Typography.Paragraph>
      <Input.Search
        allowClear
        enterButton='Ask'
        placeholder='What do you need to do?'
        value={query}
        onChange={(e) => { setQuery(e.target.value); if (!e.target.value) setResults(null); }}
        onSearch={search}
        loading={searching}
        style={{ marginBottom: 12 }}
      />
      {loading ? <div style={{ textAlign: 'center', padding: 30 }}><Spin /></div> : results ? (
        results.length ? (
          <List size='small' header={<Typography.Text strong>Best matches</Typography.Text>} dataSource={results} renderItem={topicItem} />
        ) : (
          <Empty description='No topic matches yet — try other words, or browse below. The Help Center managers see what was asked.' image={Empty.PRESENTED_IMAGE_SIMPLE}>
            <a onClick={() => { setResults(null); setQuery(''); }}>Browse all topics</a>
          </Empty>
        )
      ) : (
        <>
          {here.length > 0 && (
            <List size='small' header={<Typography.Text strong>On this page</Typography.Text>} dataSource={here} renderItem={topicItem} style={{ marginBottom: 12 }} />
          )}
          <Typography.Text strong>Browse by module</Typography.Text>
          <Collapse
            size='small'
            style={{ marginTop: 8 }}
            defaultActiveKey={byModule.length === 1 ? [byModule[0].module] : []}
            items={byModule.map((m) => ({
              key: m.module,
              label: <span>{m.module} <Typography.Text type='secondary'>({m.count})</Typography.Text></span>,
              children: m.categories.map((g) => (
                <List key={g.category} size='small' header={<Typography.Text type='secondary'>{g.category}</Typography.Text>} dataSource={g.topics} renderItem={topicItem} style={{ marginBottom: 4 }} />
              )),
            }))}
          />
        </>
      )}
    </div>
  );
};

export default HelpCenterPanel;
