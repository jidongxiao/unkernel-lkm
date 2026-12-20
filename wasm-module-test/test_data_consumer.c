typedef unsigned int uint32_t;

extern volatile uint32_t shared_counter
    __attribute__((visibility("default")));

uint32_t consumer_increment(void)
{
    return ++shared_counter;
}

uint32_t consumer_get_counter(void)
{
    return shared_counter;
}
