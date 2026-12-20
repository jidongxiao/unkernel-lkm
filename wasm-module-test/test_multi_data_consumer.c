typedef unsigned int uint32_t;

extern volatile uint32_t shared_counter
    __attribute__((visibility("default")));

extern volatile uint32_t shared_total
    __attribute__((visibility("default")));

uint32_t consumer_increment_counter(void)
{
    return ++shared_counter;
}

uint32_t consumer_increment_total(uint32_t amount)
{
    shared_total += amount;
    return shared_total;
}

uint32_t consumer_get_counter(void)
{
    return shared_counter;
}

uint32_t consumer_get_total(void)
{
    return shared_total;
}
